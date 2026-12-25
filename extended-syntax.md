# Extended syntax

Queries can have names and refer to each other. The language of one query is in [syntax](https://timeblocks.org/docs/syntax).

### Named Queries

- A query is named by its handle: a header, `@name:`, and the query runs to the next header. It may begin on the header's line, and several headers may share a line.
- A named query can be referenced by other queries: `@name` stands for `( the text of that query )`. The query may be defined before or after.
- A name is letters, digits and `_`, and starts with a letter. A name is defined once.
- `@:` is an unnamed query, labelled `query 1`, `query 2`. It cannot be referenced.
- Comments are `//` and `/* */`, as in the language. Blank lines and comments inside a query mean nothing.

```
@workday: DW(mon-fri)
@john: H(9-17)-H(12) AND @workday
```

Named queries have the following properties:

| Key | Value |
|---|---|
| `label` | the name shown instead of the handle |
| `color` | `#RGB` or `#RRGGBB` |
| `note` | free text |

A property is one line, `@name.key: value`, and sets `key` for the query `name`:

```
@workday.color: #FF0000
@workday.label: Work days
```

- The line is not part of any query, even between a query's lines. Keys are lower case and may contain `-`.
- The value is the rest of the line, trimmed. A trailing comment is part of the value. A line inside a `/* */` comment is only a comment.
- A name that has properties and no query is a mistake.

Together, the queries of a text are a set.

### Query Sets

A set has the following properties:

| Key | Value |
|---|---|
| `primary` | `@name`, the query used when none is picked. Default: the first |
| `subset` | `@a @b`, or `@a@b`: the queries to work on. Default: the primary |
| `interval` | the tick, such as `2h` |
| `duration` | the length of a window, such as `1w` or `1y + 6m` |
| `zone` | an IANA zone name |
| `column` | `hour`, `day`, `week`, `month` or `year`: what one column of a scrubber covers. A starting value for the web editor |
| `locale` | a BCP 47 language tag for the labels of a scrubber. A starting value for the web editor |
| `x-width` | columns to draw (`tb show`) |

A set property is the same line with no name, `@.key: value`, on a line of its own:

```
@.primary: @john
@.subset: @workday @john
```

NOTE: A key that starts with `x-` may be set and queried by any tool, and `tb lint` does not warn about it. Every other key that is not in the tables is kept and ignored by the reader, and `tb lint` warns about it. A page that sets its own `column` or `locale`, or a user who changes the control, comes first.

[tbjob](https://timeblocks.org/docs/tbjob) uses such keys, `@name.x-on-activated:` and its kin, to run commands on a query's schedule.

See [Extended Examples](https://timeblocks.org/docs/extended-examples).
