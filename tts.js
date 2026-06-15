export async function speak(text) {
  //const res = await fetch('http://localhost:5001/speak', {
  const res = await fetch('http://172.16.170.24:5001/speak', {
    method: "POST",
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text })
  })

  return Buffer.from(await res.arrayBuffer());
}
