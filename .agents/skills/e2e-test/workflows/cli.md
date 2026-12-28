# Command-line tools, scripts, libraries

## Launch

- Run it the way a user would: the installed command or documented invocation, from a different folder than the source, so that hidden path assumptions surface.
- `which <command>` shows whether you're running your build or an older installed copy.
- Work in a temporary folder with copies of input files. Never point a tool that writes or deletes at the user's originals.
- For a library, write a short script that uses only the public interface as the README describes it, and run the README's own examples.

## Drive

For each run, check the output, the exit code (`echo $?`), what went to the error stream instead of standard output, and the files it wrote. Compare results with an answer that you worked out independently, not with what the tool printed last time.

## Cases

- **Arguments**: none, `--help`, unknown flag, missing value, conflicting flags, a value starting with `-`, paths with spaces, quotes or unicode.
- **Input files**: missing, a folder, empty, header only, no final newline, Windows line endings, byte-order mark, non-UTF-8, very large, wrong format, one bad row among good ones.
- **Output**: destination exists, is not writable, or is the same file as the input. After a failure halfway, is the original intact?
- **Pipes**: input from a pipe, output to a file or `head`. No colors or progress bars in piped output.
- **Interrupt**: Ctrl-C partway. Is anything left half-written?
- **Repeat**: run twice in a row. Is the second run safe?
- **Environment**: missing config, missing dependency, narrow terminal, different time zone or locale.

## Look

The terminal output is the interface. Check that columns line up with long, wide (Chinese, emoji) and empty values, wording and units are consistent across commands, plurals are right, and the help text matches what the flags really do. Errors should name the problem and the next step in a line or two, exit non-zero, and not dump a stack trace for an ordinary user mistake.
