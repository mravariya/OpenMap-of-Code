import type {
  ERDiagram,
  EREntity,
  ERField,
  ERRelationship,
  SupportedLanguage,
} from "@openmap/shared";
import { entityId } from "./entityIds.js";
import type { ExtractionResult } from "./types.js";
import type Parser from "web-tree-sitter";

export type SchemaDetectionSource = ERDiagram["source"];

export interface RawSchemaResult {
  entities: EREntity[];
  relationships: ERRelationship[];
  source: SchemaDetectionSource;
}

/** Empty structural result before {@link buildMermaidErSyntax} runs on the server. */
export function emptyRawSchema(source: SchemaDetectionSource = "inferred"): RawSchemaResult {
  return { entities: [], relationships: [], source };
}

function loc(file: string, line: number): EREntity["location"] {
  return { file, startLine: line, endLine: line };
}

function mermaidSafeId(name: string): string {
  return name.replace(/[^a-zA-Z0-9_]/g, "_");
}

/** Server-side: turn resolved entities + relationships into Mermaid `erDiagram` text. */
export function buildMermaidErSyntax(entities: EREntity[], relationships: ERRelationship[]): string {
  if (entities.length === 0) {
    return "";
  }
  const lines: string[] = ["erDiagram"];
  const idMap = new Map<string, string>();
  for (const e of entities) {
    const mid = mermaidSafeId(e.tableName || e.name);
    idMap.set(e.id, mid);
    lines.push(`    ${mid} {`);
    for (const f of e.fields) {
      let tags = "";
      if (f.isPrimaryKey) {
        tags += " PK";
      }
      if (f.isForeignKey) {
        tags += " FK";
      }
      const t = mermaidSafeId(f.type || "unknown").slice(0, 32);
      lines.push(`        ${t} ${mermaidSafeId(f.name)}${tags}`);
    }
    lines.push("    }");
  }
  for (const r of relationships) {
    const a = idMap.get(r.from);
    const b = idMap.get(r.to);
    if (!a || !b) {
      continue;
    }
    const card =
      r.type === "one-to-one"
        ? "||--||"
        : r.type === "many-to-many"
          ? "}o--o{"
          : r.type === "one-to-many"
            ? "||--o{"
            : "||--o{";
    const label = (r.label || "rel").replace(/"/g, "'");
    lines.push(`    ${a} ${card} ${b} : "${label}"`);
  }
  return lines.join("\n");
}

/** Prisma: plain-text `model` blocks (handles nested `{` in bodies). */
export function extractPrismaSchema(source: string, filePath: string): RawSchemaResult {
  const entities: EREntity[] = [];
  const relationships: ERRelationship[] = [];
  const re = /model\s+(\w+)\s*\{/g;
  let m: RegExpExecArray | null;
  let lineBase = 1;
  while ((m = re.exec(source)) !== null) {
    const modelName = m[1]!;
    lineBase = source.slice(0, m.index).split(/\r?\n/).length;
    let depth = 1;
    let i = m.index + m[0].length;
    while (i < source.length && depth > 0) {
      const ch = source[i]!;
      if (ch === "{") {
        depth += 1;
      } else if (ch === "}") {
        depth -= 1;
      }
      i += 1;
    }
    const body = source.slice(m.index + m[0].length, i - 1);
    const eid = entityId(["prisma", filePath, modelName]);
    const fields: ERField[] = [];
    for (const line of body.split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith("//") || t.startsWith("@@")) {
        continue;
      }
      const fm = /^(\w+)\s+(\S+)/.exec(t);
      if (!fm) {
        continue;
      }
      const fname = fm[1]!;
      const ftype = fm[2]!.replace(/[?,[\]]/g, "");
      const isPk = /@id\b/.test(t) || /\s@id\b/.test(t);
      const relM = /@relation\s*\(\s*fields:\s*\[(\w+)\]/.exec(t);
      const isFk = !!relM || /\s@relation\b/.test(t);
      let ref: ERField["references"];
      if (relM) {
        ref = { entity: ftype, field: relM[1]! };
      }
      fields.push({
        name: fname,
        type: ftype,
        isPrimaryKey: isPk,
        isForeignKey: isFk,
        isNullable: t.includes("?") || /\boptional\b/i.test(t),
        references: ref,
      });
    }
    entities.push({
      id: eid,
      name: modelName,
      tableName: modelName,
      fields,
      location: loc(filePath, lineBase),
    });
  }
  return { entities, relationships, source: "orm" };
}

/** TypeORM: `@Entity` + `class Name`. */
export function extractTypeOrm(source: string, filePath: string): RawSchemaResult {
  const entities: EREntity[] = [];
  const rels: ERRelationship[] = [];
  const classRe =
    /@Entity(?:\([^)]*\))?\s*(?:export\s+)?class\s+(\w+)/g;
  let m: RegExpExecArray | null;
  while ((m = classRe.exec(source)) !== null) {
    const className = m[1]!;
    const line = source.slice(0, m.index).split(/\r?\n/).length;
    const eid = entityId(["typeorm", filePath, className]);
    const fields: ERField[] = [];
    const slice = source.slice(m.index, Math.min(source.length, m.index + 4000));
    const propRe =
      /@(?:Primary(?:Generated)?Column|Column)(?:\([^)]*\))?\s*(?:\r?\n\s*)*(\w+)\??\s*:/g;
    let pm: RegExpExecArray | null;
    while ((pm = propRe.exec(slice)) !== null) {
      const pname = pm[1]!;
      fields.push({
        name: pname,
        type: "column",
        isPrimaryKey: /PrimaryGeneratedColumn|PrimaryColumn/.test(slice.slice(Math.max(0, pm.index - 80), pm.index)),
        isForeignKey: false,
        isNullable: slice.slice(pm.index, pm.index + 40).includes("?"),
      });
    }
    if (fields.length === 0) {
      fields.push({
        name: "id",
        type: "unknown",
        isPrimaryKey: true,
        isForeignKey: false,
        isNullable: false,
      });
    }
    entities.push({
      id: eid,
      name: className,
      tableName: className,
      fields,
      location: loc(filePath, line),
    });
  }
  return { entities, relationships: rels, source: "orm" };
}

/** Sequelize: `sequelize.define('name'` or `Model.init(` */
export function extractSequelize(source: string, filePath: string): RawSchemaResult {
  const entities: EREntity[] = [];
  const defRe = /sequelize\.define\s*\(\s*['"](\w+)['"]/g;
  let m: RegExpExecArray | null;
  while ((m = defRe.exec(source)) !== null) {
    const n = m[1]!;
    const line = source.slice(0, m.index).split(/\r?\n/).length;
    entities.push({
      id: entityId(["sequelize", filePath, n]),
      name: n,
      tableName: n,
      fields: [{ name: "id", type: "INTEGER", isPrimaryKey: true, isForeignKey: false, isNullable: false }],
      location: loc(filePath, line),
    });
  }
  const initRe = /(\w+)\.init\s*\(/g;
  while ((m = initRe.exec(source)) !== null) {
    const n = m[1]!;
    if (n === "Model") {
      continue;
    }
    const line = source.slice(0, m.index).split(/\r?\n/).length;
    entities.push({
      id: entityId(["sequelize-init", filePath, n]),
      name: n,
      tableName: n,
      fields: [{ name: "id", type: "INTEGER", isPrimaryKey: true, isForeignKey: false, isNullable: false }],
      location: loc(filePath, line),
    });
  }
  return { entities, relationships: [], source: "orm" };
}

type DjangoRelHint = {
  declaringEntity: string;
  targetModel: string;
  fieldKind: "ForeignKey" | "OneToOneField" | "ManyToManyField";
  label: string;
};

function djangoClassBodyLooksAbstract(body: string): boolean {
  return /\bclass\s+Meta\b/.test(body) && /\babstract\s*=\s*True\b/.test(body);
}

function djangoClassLooksLikeModel(bases: string, body: string): boolean {
  if (/\bmodels\.Model\b/.test(bases)) {
    return true;
  }
  return /=\s*models\.(?:\w+Field|ForeignKey|OneToOneField|ManyToManyField)\b/.test(body);
}

/** Top-level `class Name(bases):` blocks (column 0, non-comment). */
function iterTopLevelPythonClasses(source: string): Array<{ name: string; bases: string; body: string; line: number }> {
  const lines = source.split(/\r?\n/);
  const out: Array<{ name: string; bases: string; body: string; line: number }> = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    if (/^\s*#/.test(line) || /^\s*$/.test(line)) {
      i += 1;
      continue;
    }
    if (/^\s/.test(line)) {
      i += 1;
      continue;
    }
    const m = /^class\s+(\w+)\s*\(\s*([^)]*)\s*\)\s*:\s*(?:#.*)?$/.exec(line);
    if (!m) {
      i += 1;
      continue;
    }
    const name = m[1]!;
    const bases = m[2]!;
    const lineNo = i + 1;
    i += 1;
    while (i < lines.length && /^\s*$/.test(lines[i]!)) {
      i += 1;
    }
    if (i >= lines.length) {
      out.push({ name, bases, body: "", line: lineNo });
      break;
    }
    if (!/^\s/.test(lines[i]!)) {
      out.push({ name, bases, body: "", line: lineNo });
      continue;
    }
    const bodyStart = i;
    while (i < lines.length) {
      const L = lines[i]!;
      if (!/^\s/.test(L)) {
        if (L.trim() === "") {
          i += 1;
          continue;
        }
        break;
      }
      i += 1;
    }
    const body = lines.slice(bodyStart, i).join("\n");
    out.push({ name, bases, body, line: lineNo });
  }
  return out;
}

function extractBalancedParenContent(source: string, searchFrom: number): string | null {
  const openIdx = source.indexOf("(", searchFrom);
  if (openIdx === -1) {
    return null;
  }
  let depth = 1;
  let j = openIdx + 1;
  while (j < source.length && depth > 0) {
    const c = source[j]!;
    if (c === "(") {
      depth += 1;
    } else if (c === ")") {
      depth -= 1;
    }
    j += 1;
  }
  return source.slice(openIdx + 1, j - 1);
}

function djangoFirstPositionalRelationTarget(body: string, matchStart: number): string | null {
  const inner = extractBalancedParenContent(body, matchStart);
  if (!inner) {
    return null;
  }
  const first = inner.split(",")[0]!.trim();
  const q = /^['"]([^'"]+)['"]/.exec(first);
  if (q) {
    return q[1]!;
  }
  const id = /^(\w+)/.exec(first);
  return id ? id[1]! : null;
}

function collectDjangoRelationHints(entityName: string, body: string): DjangoRelHint[] {
  const hints: DjangoRelHint[] = [];
  const relRe = /(\w+)\s*=\s*models\.(ForeignKey|OneToOneField|ManyToManyField)\s*\(/g;
  let rm: RegExpExecArray | null;
  while ((rm = relRe.exec(body)) !== null) {
    const label = rm[1]!;
    const fieldKind = rm[2] as DjangoRelHint["fieldKind"];
    const rawTarget = djangoFirstPositionalRelationTarget(body, rm.index);
    if (!rawTarget || rawTarget === "self") {
      continue;
    }
    const targetModel = rawTarget.includes(".") ? rawTarget.split(".").pop()! : rawTarget;
    hints.push({ declaringEntity: entityName, targetModel, fieldKind, label });
  }
  return hints;
}

function resolveDjangoRelationshipHints(entities: EREntity[], hints: DjangoRelHint[]): ERRelationship[] {
  const byName = new Map<string, EREntity>();
  for (const e of entities) {
    byName.set(e.name.toLowerCase(), e);
  }
  const out: ERRelationship[] = [];
  for (const h of hints) {
    const fromEnt = byName.get(h.declaringEntity.toLowerCase());
    const targetEnt = byName.get(h.targetModel.toLowerCase());
    if (!fromEnt || !targetEnt) {
      continue;
    }
    if (h.fieldKind === "ForeignKey") {
      out.push({
        id: entityId(["djfk", fromEnt.id, h.label, targetEnt.id]),
        from: targetEnt.id,
        to: fromEnt.id,
        type: "one-to-many",
        label: h.label,
      });
    } else if (h.fieldKind === "OneToOneField") {
      out.push({
        id: entityId(["djo2o", fromEnt.id, h.label, targetEnt.id]),
        from: targetEnt.id,
        to: fromEnt.id,
        type: "one-to-one",
        label: h.label,
      });
    } else {
      const [a, b] =
        fromEnt.name.toLowerCase() < targetEnt.name.toLowerCase()
          ? [fromEnt, targetEnt]
          : [targetEnt, fromEnt];
      out.push({
        id: entityId(["djm2m", fromEnt.id, h.label, targetEnt.id]),
        from: a.id,
        to: b.id,
        type: "many-to-many",
        label: h.label,
      });
    }
  }
  return out;
}

function extractDjangoModelsFromSource(source: string, filePath: string): { entities: EREntity[]; hints: DjangoRelHint[] } {
  const normalizedPath = filePath.replace(/\\/g, "/");
  if (/\/migrations\//.test(normalizedPath)) {
    return { entities: [], hints: [] };
  }
  const entities: EREntity[] = [];
  const hints: DjangoRelHint[] = [];
  for (const cls of iterTopLevelPythonClasses(source)) {
    if (!djangoClassLooksLikeModel(cls.bases, cls.body)) {
      continue;
    }
    if (djangoClassBodyLooksAbstract(cls.body)) {
      continue;
    }
    const fields: ERField[] = [];
    const fieldRe = /^\s*(\w+)\s*=\s*models\.(\w+)/gm;
    let fm: RegExpExecArray | null;
    while ((fm = fieldRe.exec(cls.body)) !== null) {
      const fname = fm[1]!;
      const fkind = fm[2]!;
      const isFk = fkind === "ForeignKey" || fkind === "OneToOneField";
      const slice = cls.body.slice(fm.index, fm.index + 200);
      fields.push({
        name: fname,
        type: fkind,
        isPrimaryKey: fkind === "AutoField" || fname === "id",
        isForeignKey: isFk,
        isNullable: /null=True/.test(slice) || /blank=True/.test(slice),
      });
    }
    if (fields.length === 0) {
      fields.push({
        name: "id",
        type: "AutoField",
        isPrimaryKey: true,
        isForeignKey: false,
        isNullable: false,
      });
    }
    entities.push({
      id: entityId(["django", filePath, cls.name]),
      name: cls.name,
      tableName: cls.name.toLowerCase(),
      fields,
      location: loc(filePath, cls.line),
    });
    hints.push(...collectDjangoRelationHints(cls.name, cls.body));
  }
  return { entities, hints };
}

/** Django: models inheriting `models.Model`, abstract bases (e.g. TimestampedModel), or declaring `models.*` fields. */
export function extractDjangoModels(source: string, filePath: string): RawSchemaResult {
  const { entities, hints } = extractDjangoModelsFromSource(source, filePath);
  return {
    entities,
    relationships: resolveDjangoRelationshipHints(entities, hints),
    source: "orm",
  };
}

/** SQLAlchemy: `class Name(Base):` or `class Name(DeclarativeBase):` with Column( */
export function extractSqlAlchemy(source: string, filePath: string): RawSchemaResult {
  const entities: EREntity[] = [];
  const re = /class\s+(\w+)\s*\([^)]*\bBase\b[^)]*\)\s*:/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source)) !== null) {
    const n = m[1]!;
    if (n === "Base") {
      continue;
    }
    const line = source.slice(0, m.index).split(/\r?\n/).length;
    const fields: ERField[] = [];
    const tail = source.slice(m.index, m.index + 12000);
    const colRe = /(\w+)\s*=\s*Column\s*\(/g;
    let cm: RegExpExecArray | null;
    while ((cm = colRe.exec(tail)) !== null) {
      const fname = cm[1]!;
      const chunk = tail.slice(cm.index, cm.index + 200);
      const isPk = /primary_key\s*=\s*True/.test(chunk);
      const isFk = /ForeignKey\s*\(/.test(chunk);
      fields.push({
        name: fname,
        type: "Column",
        isPrimaryKey: isPk,
        isForeignKey: isFk,
        isNullable: /nullable\s*=\s*True/.test(chunk),
      });
    }
    const mappedRe = /(\w+)\s*:\s*Mapped\s*\[/g;
    while ((cm = mappedRe.exec(tail)) !== null) {
      const fname = cm[1]!;
      fields.push({
        name: fname,
        type: "Mapped",
        isPrimaryKey: fname === "id",
        isForeignKey: /ForeignKey|Mapped.*ForeignKey/i.test(tail.slice(cm.index, cm.index + 120)),
        isNullable: false,
      });
    }
    if (fields.length === 0) {
      fields.push({
        name: "id",
        type: "Integer",
        isPrimaryKey: true,
        isForeignKey: false,
        isNullable: false,
      });
    }
    entities.push({
      id: entityId(["sqlalchemy", filePath, n]),
      name: n,
      tableName: n.toLowerCase(),
      fields,
      location: loc(filePath, line),
    });
  }
  return { entities, relationships: [], source: "orm" };
}

/** GORM: `type Struct struct` with `gorm:` tags */
export function extractGorm(source: string, filePath: string): RawSchemaResult {
  const entities: EREntity[] = [];
  const re = /type\s+(\w+)\s+struct\s*\{/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source)) !== null) {
    const n = m[1]!;
    const line = source.slice(0, m.index).split(/\r?\n/).length;
    const tail = source.slice(m.index, m.index + 6000);
    if (!/`gorm:"/.test(tail)) {
      continue;
    }
    const fields: ERField[] = [];
    const fieldRe = /(\w+)\s+\S+\s+`gorm:"([^"]*)"/g;
    let fm: RegExpExecArray | null;
    while ((fm = fieldRe.exec(tail)) !== null) {
      const fname = fm[1]!;
      const tag = fm[2]!;
      fields.push({
        name: fname,
        type: "field",
        isPrimaryKey: /primaryKey/.test(tag),
        isForeignKey: /foreignKey|references:/.test(tag),
        isNullable: false,
      });
    }
    if (fields.length) {
      entities.push({
        id: entityId(["gorm", filePath, n]),
        name: n,
        tableName: n,
        fields,
        location: loc(filePath, line),
      });
    }
  }
  return { entities, relationships: [], source: "orm" };
}

/** JPA / Hibernate: `@Entity` on Java class */
export function extractJpa(source: string, filePath: string): RawSchemaResult {
  const entities: EREntity[] = [];
  const re = /@Entity\b[\s\S]{0,400}?public\s+class\s+(\w+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source)) !== null) {
    const n = m[1]!;
    const line = source.slice(0, m.index).split(/\r?\n/).length;
    const fields: ERField[] = [];
    const tail = source.slice(m.index, m.index + 12000);
    const propRe = /private\s+(\w+(?:<[^>]+>)?)\s+(\w+)\s*;/g;
    let cm: RegExpExecArray | null;
    while ((cm = propRe.exec(tail)) !== null) {
      const ftype = cm[1]!;
      const fname = cm[2]!;
      const pre = tail.slice(Math.max(0, cm.index - 200), cm.index);
      fields.push({
        name: fname,
        type: ftype,
        isPrimaryKey: /@Id\b/.test(pre),
        isForeignKey: /@ManyToOne|@OneToOne|@JoinColumn\b/.test(pre.slice(-120)),
        isNullable: false,
      });
    }
    if (fields.length === 0) {
      fields.push({
        name: "id",
        type: "Long",
        isPrimaryKey: true,
        isForeignKey: false,
        isNullable: false,
      });
    }
    entities.push({
      id: entityId(["jpa", filePath, n]),
      name: n,
      tableName: n,
      fields,
      location: loc(filePath, line),
    });
  }
  return { entities, relationships: [], source: "orm" };
}

/** EF Core: `public DbSet<Ent>` */
export function extractEfCore(source: string, filePath: string): RawSchemaResult {
  const entities: EREntity[] = [];
  const re = /DbSet\s*<\s*(\w+)\s*>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source)) !== null) {
    const n = m[1]!;
    const line = source.slice(0, m.index).split(/\r?\n/).length;
    entities.push({
      id: entityId(["ef", filePath, n]),
      name: n,
      tableName: n,
      fields: [{ name: "Id", type: "int", isPrimaryKey: true, isForeignKey: false, isNullable: false }],
      location: loc(filePath, line),
    });
  }
  return { entities, relationships: [], source: "orm" };
}

/** Raw SQL `CREATE TABLE` */
export function extractSqlCreateTables(source: string, filePath: string): RawSchemaResult {
  const entities: EREntity[] = [];
  const relationships: ERRelationship[] = [];
  const re = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"]?(\w+)[`"]?\s*\(([\s\S]*?)\)\s*;/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source)) !== null) {
    const table = m[1]!;
    const body = m[2]!;
    const line = source.slice(0, m.index).split(/\r?\n/).length;
    const eid = entityId(["sql", filePath, table]);
    const fields: ERField[] = [];
    for (const rawLine of body.split(/\r?\n/)) {
      const lineTrim = rawLine.trim();
      if (!lineTrim || lineTrim.startsWith("--") || /^(CONSTRAINT|PRIMARY|FOREIGN|UNIQUE|KEY|CHECK)\b/i.test(lineTrim)) {
        continue;
      }
      const col = /^[`"]?(\w+)[`"]?\s+(\w+)/i.exec(lineTrim);
      if (!col) {
        continue;
      }
      const fname = col[1]!;
      const ftype = col[2]!;
      const isPk = /\bPRIMARY\s+KEY\b/i.test(lineTrim) || /\bPRIMARY\b/i.test(lineTrim);
      const fk = /REFERENCES\s+[`"]?(\w+)[`"]?\s*\(\s*[`"]?(\w+)[`"]?\s*\)/i.exec(lineTrim);
      fields.push({
        name: fname,
        type: ftype,
        isPrimaryKey: isPk,
        isForeignKey: !!fk,
        isNullable: /\bNOT\s+NULL\b/i.test(lineTrim) ? false : true,
        references: fk ? { entity: fk[1]!, field: fk[2]! } : undefined,
      });
    }
    if (fields.length) {
      entities.push({
        id: eid,
        name: table,
        tableName: table,
        fields,
        location: loc(filePath, line),
      });
    }
  }
  const byTable = new Map<string, EREntity>();
  for (const e of entities) {
    byTable.set(e.tableName.toLowerCase(), e);
  }
  for (const e of entities) {
    for (const f of e.fields) {
      if (!f.references) {
        continue;
      }
      const tgt = byTable.get(f.references.entity.toLowerCase());
      if (tgt) {
        relationships.push({
          id: entityId(["sqlfk", e.tableName, f.name, tgt.tableName]),
          from: tgt.id,
          to: e.id,
          type: "one-to-many",
          label: f.name,
        });
      }
    }
  }
  return { entities, relationships, source: "sql" };
}

const NAMING_ID = /^([a-zA-Z][a-zA-Z0-9]*)[Ii]d$|^([a-zA-Z][a-zA-Z0-9]*)_id$/;

/** `{Entity}Id` / `entity_id` → relationship when an entity with that name exists. */
export function inferRelationshipsFromNaming(entities: EREntity[]): ERRelationship[] {
  const byName = new Map<string, EREntity>();
  for (const e of entities) {
    byName.set(e.name.toLowerCase(), e);
    byName.set(e.tableName.toLowerCase(), e);
  }
  const out: ERRelationship[] = [];
  for (const e of entities) {
    for (const f of e.fields) {
      if (f.isForeignKey && f.references) {
        continue;
      }
      const mm = NAMING_ID.exec(f.name);
      if (!mm) {
        continue;
      }
      const entName = (mm[1] ?? mm[2])!;
      const target = byName.get(entName.toLowerCase());
      if (!target || target.id === e.id) {
        continue;
      }
      f.isForeignKey = true;
      f.references = { entity: target.name, field: "id" };
      out.push({
        id: entityId(["nameinf", e.id, f.name, target.id]),
        from: target.id,
        to: e.id,
        type: "one-to-many",
        label: f.name,
      });
    }
  }
  return out;
}

export type ProjectFileInput = {
  relativePath: string;
  source: string;
  language: SupportedLanguage | null;
};

/**
 * ORM / SQL detection priority (first non-empty win). Naming-based FK inference runs in {@link toErDiagram}.
 */
export function detectSchemaInProject(files: ProjectFileInput[]): RawSchemaResult {
  const prismaFiles = files.filter((f) => f.relativePath.endsWith("schema.prisma"));
  for (const f of prismaFiles) {
    const r = extractPrismaSchema(f.source, f.relativePath);
    if (r.entities.length) {
      return r;
    }
  }

  const tsJs = files.filter((f) => /\.(tsx?|jsx?|mjs|cjs)$/.test(f.relativePath));
  for (const f of tsJs) {
    const r = extractTypeOrm(f.source, f.relativePath);
    if (r.entities.length) {
      return r;
    }
  }
  for (const f of tsJs) {
    const r = extractSequelize(f.source, f.relativePath);
    if (r.entities.length) {
      return r;
    }
  }

  const py = files.filter((f) => f.relativePath.endsWith(".py"));
  const djangoEntities: EREntity[] = [];
  const djangoHints: DjangoRelHint[] = [];
  for (const f of py) {
    const part = extractDjangoModelsFromSource(f.source, f.relativePath);
    djangoEntities.push(...part.entities);
    djangoHints.push(...part.hints);
  }
  if (djangoEntities.length) {
    return {
      entities: djangoEntities,
      relationships: resolveDjangoRelationshipHints(djangoEntities, djangoHints),
      source: "orm",
    };
  }
  for (const f of py) {
    const s = extractSqlAlchemy(f.source, f.relativePath);
    if (s.entities.length) {
      return s;
    }
  }

  const go = files.filter((f) => f.relativePath.endsWith(".go"));
  for (const f of go) {
    const r = extractGorm(f.source, f.relativePath);
    if (r.entities.length) {
      return r;
    }
  }

  const java = files.filter((f) => f.relativePath.endsWith(".java"));
  for (const f of java) {
    const r = extractJpa(f.source, f.relativePath);
    if (r.entities.length) {
      return r;
    }
  }

  const cs = files.filter((f) => f.relativePath.endsWith(".cs"));
  for (const f of cs) {
    const r = extractEfCore(f.source, f.relativePath);
    if (r.entities.length) {
      return r;
    }
  }

  const merged: RawSchemaResult = { entities: [], relationships: [], source: "sql" };
  const sqlFiles = files.filter((f) => /\.(sql|ddl)$/i.test(f.relativePath));
  for (const f of sqlFiles) {
    const r = extractSqlCreateTables(f.source, f.relativePath);
    merged.entities.push(...r.entities);
    merged.relationships.push(...r.relationships);
  }
  if (merged.entities.length) {
    return merged;
  }

  return emptyRawSchema("inferred");
}

export function toErDiagram(raw: RawSchemaResult): ERDiagram {
  const naming = inferRelationshipsFromNaming(raw.entities);
  const rels = [...raw.relationships];
  for (const r of naming) {
    if (!rels.some((x) => x.id === r.id)) {
      rels.push(r);
    }
  }
  return {
    entities: raw.entities,
    relationships: rels,
    source: raw.source,
    mermaidSyntax: buildMermaidErSyntax(raw.entities, rels),
  };
}

export class SchemaExtractor {
  extract(
    _tree: Parser.Tree,
    _filePath: string,
    _language: SupportedLanguage,
    _source: string,
  ): ExtractionResult {
    return { functions: [], classes: [], variables: [], imports: [] };
  }
}
