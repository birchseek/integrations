export {
  check,
  RULES,
  type CheckOptions,
  type Finding,
  type RuleId,
  type Severity,
} from "./check.ts";
export {
  position,
  type Block,
  type Document,
  type Heading,
  type Image,
  type Link,
  type Span,
} from "./document.ts";
export { findKeyword, type KeywordPlace } from "./keyword.ts";
export { fit, measureAt, SURFACES, type Fit, type Measure, type Surface } from "./width.ts";
