export async function* makeTextFileLineIterator(file: Blob): AsyncGenerator<string> {
  const decoder = new TextDecoder('utf-8');
  const reader = file.stream().getReader();
  let { value, done } = await reader.read();
  let text = value ? decoder.decode(value, { stream: true }) : '';
  const lineSeparator = /\r\n|\n|\r/gm;
  let lineStart = 0;
  for (;;) {
    const match = lineSeparator.exec(text);
    if (match) {
      yield text.substring(lineStart, match.index);
      lineStart = lineSeparator.lastIndex;
    } else {
      if (done) break;
      const tail = text.substr(lineStart);
      ({ value, done } = await reader.read());
      text = tail + (value ? decoder.decode(value, { stream: true }) : '');
      lineStart = lineSeparator.lastIndex = 0;
    }
  }
  if (lineStart < text.length) yield text.substr(lineStart);
}
