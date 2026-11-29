%dw 2.0
import substring from dw::core::Strings

fun titleCase(str) =
  upper(substring(str, 0, 1)) ++ lower(substring(str, 1, sizeOf(str)))
