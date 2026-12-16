// `File` and `FormData` are happy-dom's in tests, which bun's `Request` can't send.

export const NativeFile = (await new Response(
  `--x\r\nContent-Disposition: form-data; name="f"; filename="a"\r\n\r\n\r\n--x--`,
  { headers: { "content-type": "multipart/form-data; boundary=x" } }
).formData()).get("f")!.constructor as typeof File

export const NativeForm = (await new Response("a=b", {
  headers: { "content-type": "application/x-www-form-urlencoded" },
}).formData()).constructor as typeof FormData
