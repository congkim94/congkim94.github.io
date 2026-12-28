# APIs, servers, cloud functions, database rules

## Launch

- Run it locally with the project's emulator, container or dev server, against a throwaway database. **Check which database and keys the environment points to before the first write.** A local server connected to production data is a common and expensive surprise.
- Restart after changes unless you have seen hot reload pick them up.
- Test outside services (payments, email, push) in their test mode or with a stub. Never trigger a real send.

## Drive

Send real HTTP requests as each kind of client would, then check three things: the response, what was stored, and the server log. A 200 with nothing saved, or a 500 after a partial write, only shows when you check all three.

If an app or site consumes the API, run that client against it too. Mismatched field names, nulls and date formats show up there.

## Cases

- **Who**: no token, expired token, valid token for a different user, ordinary user on an admin route. Try reading and changing another user's record by its id.
- **Body**: missing field, extra field, wrong type, null, empty list, huge payload, broken JSON, wrong content type.
- **Repeats**: the same request twice, a retry after a timeout, a webhook delivered twice or out of order. Creating, charging or sending must happen once.
- **At once**: two updates to the same record in parallel. Is one lost? Do counts and unique constraints hold?
- **Lists**: empty, one page exactly, one item more, past the last page, items added while paging.
- **Partial failure**: a dependency that is slow, down or returns nonsense. Is there a timeout, and is half-finished work undone?
- **Old clients**: apps already installed send the old request shape and read the old response shape. Both must still work.
- **Migrations**: run on a copy with realistic old rows, then run again to see that it is safe to repeat.

For database rules (Firestore, row-level security and similar), use the emulator and test both sides: allowed access succeeds, and each forbidden one is refused. Include list queries as well as single reads.

## Responses

Errors should have the right status, say what was wrong in terms the client can act on, and reveal no stack traces, queries, secrets or whether another user's record exists. Field names, casing and date formats should match the neighboring endpoints.
