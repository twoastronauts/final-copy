# Reporting a security problem

Report privately to the project owner through GitHub private vulnerability reporting if enabled. Include the version, operating system and steps needed to observe the problem using a synthetic document. Remove personal scripts, collaborator credentials and filesystem paths before sharing logs. Avoid posting sensitive reports or private screenplay files to a public issue.

The Electron renderer uses sandboxing and context isolation. File and print operations go through the main process. A remotely hosted collaboration relay requires a shared key and a TLS endpoint. Protect the local versions folder and backups with the same access controls as the screenplay.
