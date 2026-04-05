import type {
  ClassEntity,
  FunctionEntity,
  ImportEntity,
  VariableEntity,
} from "@openmap/shared";

export interface ExtractionResult {
  functions: FunctionEntity[];
  classes: ClassEntity[];
  variables: VariableEntity[];
  imports: ImportEntity[];
}
