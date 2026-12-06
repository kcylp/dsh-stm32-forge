import { detectEncoding, replaceLineRange, encodeText } from "../lib/engine/text-file.js";

const text = ["/* 注释 */", "int main(void) {", "  /* USER CODE BEGIN 0 */", "  /* USER CODE END 0 */", "}", ""].join("\r\n");
const buf = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, "utf16le")]);
console.log("detect:", detectEncoding(buf));
console.log("encodeText utf16le bytes:", encodeText("uint32_t t = 0;", "utf16le").bytes.toString("hex"));
const result = replaceLineRange(buf, 3, 3, ["  uint32_t t = 0;"], "\r\n", "utf16le");
console.log("ok:", result.ok, "err:", result.error);
console.log("decoded:", new TextDecoder("utf-16le").decode(result.bytes.subarray(2)));
