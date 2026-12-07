import { createInterface } from 'node:readline/promises';

/**
 * Terminal input for operator commands. With a terminal, questions are asked one by one and
 * passwords are typed without echo. Without one (input piped from a file or another program),
 * answers are read line by line in the same order, so the commands can be scripted.
 */
export interface Prompter {
  ask(question: string): Promise<string>;
  askHidden(question: string): Promise<string>;
  close(): void;
}

export class AbortedByUserError extends Error {
  constructor() {
    super('Cancelled.');
    this.name = 'AbortedByUserError';
  }
}

export function createPrompter(
  input: NodeJS.ReadStream = process.stdin,
  output: NodeJS.WriteStream = process.stdout,
): Prompter {
  return input.isTTY ? terminalPrompter(input, output) : pipedPrompter(input, output);
}

function terminalPrompter(input: NodeJS.ReadStream, output: NodeJS.WriteStream): Prompter {
  return {
    async ask(question) {
      const rl = createInterface({ input, output });
      try {
        return await rl.question(question);
      } finally {
        rl.close();
      }
    },
    askHidden(question) {
      output.write(question);
      return new Promise<string>((resolve, reject) => {
        let value = '';
        input.setRawMode(true);
        input.resume();
        input.setEncoding('utf8');
        const finish = (done: () => void) => {
          input.setRawMode(false);
          input.pause();
          input.removeListener('data', onData);
          output.write('\n');
          done();
        };
        const onData = (chunk: string) => {
          for (const char of chunk) {
            if (char === '\r' || char === '\n') return finish(() => resolve(value));
            if (char === '\u0003') return finish(() => reject(new AbortedByUserError()));
            if (char === '\u007f' || char === '\b') value = [...value].slice(0, -1).join('');
            else if (char >= ' ') value += char;
          }
        };
        input.on('data', onData);
      });
    },
    close() {
      // Nothing is held between questions.
    },
  };
}

function pipedPrompter(input: NodeJS.ReadStream, output: NodeJS.WriteStream): Prompter {
  const rl = createInterface({ input, terminal: false });
  const lines = rl[Symbol.asyncIterator]();
  const next = async (question: string) => {
    output.write(question);
    const line = await lines.next();
    output.write('\n');
    if (line.done) throw new AbortedByUserError();
    return line.value;
  };
  return { ask: next, askHidden: next, close: () => rl.close() };
}
