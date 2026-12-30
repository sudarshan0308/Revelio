/* ------------------------------------------------------------------ */
/* Secret / credential redaction                                      */
/* ------------------------------------------------------------------ */

// Patterns that commonly indicate leaked credentials. Order matters: more
// specific patterns first so they are redacted precisely.
const SECRET_PATTERNS: Array<{ name: string; re: RegExp; replacement: string }> = [
  { name: 'aws_access_key', re: /AKIA[0-9A-Z]{16}/g, replacement: '[REDACTED_AWS_ACCESS_KEY]' },
  { name: 'aws_secret_key', re: /[0-9a-zA-Z/+]{40}/g, replacement: '[REDACTED_AWS_SECRET_KEY]' },
  { name: 'github_token', re: /(ghp|gho|ghu|ghs|ghr)_[0-9A-Za-z]{36,}/g, replacement: '[REDACTED_GITHUB_TOKEN]' },
  { name: 'generic_api_key', re: /(api[_-]?key|apikey|secret[_-]?key|access[_-]?token)\s*[:=]\s*['"]?([0-9A-Za-z\-_]{16,})['"]?/gi, replacement: '$1: [REDACTED]' },
  { name: 'private_key_block', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, replacement: '[REDACTED_PRIVATE_KEY_BLOCK]' },
  { name: 'jwt', re: /eyJ[a-zA-Z0-9_-]+\.eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/g, replacement: '[REDACTED_JWT]' },
  { name: 'connection_string', re: /(mongodb|postgres|postgresql|mysql|redis)(\+srv)?:\/\/[^\s"'<>\]]+/gi, replacement: '[REDACTED_CONNECTION_STRING]' },
];

export interface SecretWarning {
  type: string;
  file_path: string | null;
  redacted: boolean;
}

export interface RedactResult {
  text: string;
  warnings: SecretWarning[];
}

/**
 * Scan `text` for credentials and replace them with redaction markers.
 * Returns the sanitized text plus a list of warnings describing what was found.
 */
export function redactSecrets(text: string, filePath: string | null = null): RedactResult {
  let cleaned = text;
  const warnings: SecretWarning[] = [];

  for (const { name, re, replacement } of SECRET_PATTERNS) {
    let match: RegExpExecArray | null;
    re.lastIndex = 0;
    while ((match = re.exec(cleaned)) !== null) {
      warnings.push({ type: name, file_path: filePath, redacted: true });
      cleaned = cleaned.slice(0, match.index) + replacement + cleaned.slice(match.index + match[0].length);
      // Reset lastIndex because the string changed length
      re.lastIndex = match.index + replacement.length;
    }
  }

  return { text: cleaned, warnings };
}

export function redactSecretsInFiles(files: Array<{ path: string; content: string }>): {
  files: Array<{ path: string; content: string }>;
  warnings: SecretWarning[];
} {
  const warnings: SecretWarning[] = [];
  const cleaned = files.map((f) => {
    const result = redactSecrets(f.content, f.path);
    warnings.push(...result.warnings);
    return { path: f.path, content: result.text };
  });
  return { files: cleaned, warnings };
}
