%dw 2.0
import drop from dw::core::Arrays
output application/json

// Split a raw CSV-like text report into structured records
var lines = trim(payload) splitBy "\n"
var header = lines[0] splitBy ","
var rows = drop(lines, 1)

fun parseLine(line: String) =
  zip(header, line splitBy ",")
reduce ((pair, acc = { }) -> acc ++ { (trim(pair[0])): trim(pair[1]) })

---
{
  totalLines: sizeOf(rows),
  records: rows map parseLine($)
}
