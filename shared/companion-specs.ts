export type AppSelector = { names: string[]; path?: string; title?: string; commandLine?: string; monitor?: string[] };
export type AppIdentity = { title?: string; commandLine?: string };
export const COMPANIONS = [
	{ uuid: "com.windowstoolkit.vscode", name: "VS Code", kinds: ["vscode"], match: /visual studio code|\bvs ?code\b|vscodium|\bcode( - insiders)?\.exe\b|Microsoft\.VisualStudioCode/i, selector: { names: ["Code", "Code - Insiders", "VSCodium"] } },
	{ uuid: "com.windowstoolkit.chatgpt", name: "ChatGPT", kinds: [] as string[], match: /chatgpt|OpenAI\.(ChatGPT|Codex)/i, selector: { names: ["ChatGPT", "Codex"], path: "(?:OpenAI\\.(?:Codex|ChatGPT)|[\\\\/]ChatGPT[\\\\/])" } },
	{ uuid: "com.windowstoolkit.claude", name: "Claude", kinds: [] as string[], match: /\bclaude\b/i, selector: { names: ["Claude"], path: "(?:[\\\\/]Claude(?:_[^\\\\/]+)?[\\\\/]|[\\\\/]Anthropic[\\\\/])" } },
	{ uuid: "com.windowstoolkit.thinkorswim", name: "thinkorswim", kinds: [] as string[], match: /thinkorswim/i, selector: { names: ["thinkorswim", "javaw", "java"], path: "[\\\\/]thinkorswim(?:[\\\\/]|\\.exe$)", title: "thinkorswim", commandLine: "thinkorswim", monitor: ["thinkorswim"] } },
	{ uuid: "com.windowstoolkit.fidelitytrader", name: "Fidelity Trader+", kinds: [] as string[], match: /Fidelity Trader\+|68D72461-B3DB-4FE2-AE47-50EF0FD7254F/i, selector: { names: ["Fidelity Trader+"], path: "[\\\\/]68D72461-B3DB-4FE2-AE47-50EF0FD7254F_" } },
];

const GENERIC_JAVA = /^(java|javaw)$/i;
function hits(pattern: string | undefined, value: string | undefined): boolean {
	return !!pattern && !!value && new RegExp(pattern, "i").test(value);
}

/** Process name must match. Generic java/javaw also need a thinkorswim path, command line or window title. */
export function matchesApp(selector: AppSelector, name: string, path = "", identity: AppIdentity = {}): boolean {
	const processName = name.replace(/\.exe$/i, "");
	if (!selector.names.some((n) => n.toLowerCase() === processName.toLowerCase())) return false;
	const pathOk = hits(selector.path, path);
	const titleOk = hits(selector.title, identity.title);
	const commandOk = hits(selector.commandLine, identity.commandLine);
	if (GENERIC_JAVA.test(processName)) return pathOk || titleOk || commandOk;
	if (!selector.path || pathOk) return true;
	return titleOk || commandOk;
}
