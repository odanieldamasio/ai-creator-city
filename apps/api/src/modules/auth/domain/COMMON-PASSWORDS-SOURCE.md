# Common password list: source and license

`common-passwords.txt` is the bundled list of commonly used passwords checked by the owner
password policy (spec FR-039).

- **Source**: `Passwords/Common-Credentials/100k-most-used-passwords-NCSC.txt` from SecLists
  (<https://github.com/danielmiessler/SecLists>), the 100,000 most used passwords published by
  the UK National Cyber Security Centre from Have I Been Pwned data.
- **Retrieved**: 2026-12-07. SHA-256 of the downloaded file:
  `c2e5696882c603b76bb67a47ee970897e5a76fc4c3f5547abe3d0ca340c576e0` (99,840 lines).
- **License**: SecLists is distributed under the MIT License, Copyright (c) 2018 Daniel Miessler.

## How the bundled file was derived

1. Each line was trimmed and lower-cased (JavaScript `toLowerCase`, the same normalization the
   policy applies before lookup); empty lines and lines with control characters were dropped.
2. Only entries of at least 12 characters (code points) were kept: shorter passwords already fail
   the 12-character rule, so listing them would change nothing.
3. Hashcat `$hex[...]` encoding artifacts were removed, duplicates removed, and the result sorted.

The result has 1,195 entries. To refresh it, repeat these steps on a newer copy of the source
file and update the retrieval date, checksum, and entry count above.
