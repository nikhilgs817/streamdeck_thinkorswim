import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { appendFileSync } from "node:fs";
import type { AppSelector } from "./companion-specs.js";
import type { PsResult } from "./ps.js";

export type TradingChord = { key: number; modifiers: number[] };
const NAMED_KEYS: Record<string, number> = {
	";": 0xba, "=": 0xbb, ",": 0xbc, "-": 0xbd, ".": 0xbe, "/": 0xbf, "`": 0xc0,
	"[": 0xdb, "\\": 0xdc, "]": 0xdd, "'": 0xde, "+": 0xbb, space: 0x20,
};
/** Exactly one app hotkey. Trade actions never append Enter or a second shortcut. */
export function tradingChord(text: string): TradingChord | undefined {
	const chord = text.trim();
	if (!chord || /\s/.test(chord)) return;
	const parts = chord.split(/\+(?=.)/).map((p) => p.trim()).filter(Boolean);
	const modifiers: number[] = [];
	let key: number | undefined;
	let plusNeedsShift = false;
	for (const raw of parts) {
		const part = raw.toLowerCase();
		const modifier = ({ ctrl: 0x11, control: 0x11, alt: 0x12, shift: 0x10 } as Record<string, number>)[part];
		if (modifier) { if (modifiers.includes(modifier)) return; modifiers.push(modifier); continue; }
		if (key !== undefined) return;
		if (/^[a-z0-9]$/.test(part)) key = part.toUpperCase().charCodeAt(0);
		else if (/^f([1-9]|1\d|2[0-4])$/.test(part)) key = 0x6f + Number(part.slice(1));
		else if (/^(numpad|kp_)[0-9]$/.test(part)) key = 0x60 + Number(part.slice(-1));
		else if (NAMED_KEYS[part] !== undefined) { key = NAMED_KEYS[part]; plusNeedsShift = part === "+"; }
		else return;
	}
	if (plusNeedsShift && !modifiers.includes(0x10)) modifiers.push(0x10);
	if (key === undefined || (!modifiers.some(m => m === 0x11 || m === 0x12) && !(key >= 0x70 && key <= 0x87))) return;
	return { key, modifiers };
}

export const TRADING_INPUT_SCRIPT = String.raw`
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
Add-Type @'
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
public static class TradingKeyboard {
 [StructLayout(LayoutKind.Sequential)] struct INPUT { public uint type; public UNION data; }
 [StructLayout(LayoutKind.Explicit)] struct UNION { [FieldOffset(0)] public MOUSEINPUT mouse; [FieldOffset(0)] public KEYBDINPUT keyboard; }
 [StructLayout(LayoutKind.Sequential)] struct MOUSEINPUT { public int x,y; public uint mouseData,flags,time; public UIntPtr extra; }
 [StructLayout(LayoutKind.Sequential)] struct KEYBDINPUT { public ushort key,scan; public uint flags,time; public UIntPtr extra; }
 public delegate bool EnumProc(IntPtr h,IntPtr l);
 [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr w,out uint pid);
 [DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
 [DllImport("user32.dll",SetLastError=true)] static extern uint SendInput(uint count,INPUT[] inputs,int size);
 [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc callback,IntPtr l);
 [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
 [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
 [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h,int n);
 [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
 [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
 [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a,uint b,bool attach);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h,StringBuilder s,int n);
 [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
 [DllImport("kernel32.dll",SetLastError=true)] static extern IntPtr OpenProcess(uint access,bool inherit,uint pid);
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern bool QueryFullProcessImageName(IntPtr p,uint flags,StringBuilder path,ref uint size);
 [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr p);
 static INPUT Key(int key,bool up) { return new INPUT { type=1,data=new UNION { keyboard=new KEYBDINPUT { key=(ushort)key,flags=up?2u:0u } } }; }
 static string ProcessPath(uint pid) {
  IntPtr handle=OpenProcess(0x1000,false,pid); if(handle==IntPtr.Zero) return "";
  var path=new StringBuilder(32768); uint length=(uint)path.Capacity;
  try { return QueryFullProcessImageName(handle,0,path,ref length)?path.ToString():""; } finally { CloseHandle(handle); }
 }
 static string WindowTitle(IntPtr h) { var s=new StringBuilder(512); GetWindowText(h,s,s.Capacity); return s.ToString(); }
 static bool TitleMatch(uint pid,string titlePat) {
  if(string.IsNullOrEmpty(titlePat)) return false;
  bool hit=false;
  EnumWindows(delegate(IntPtr h,IntPtr l){ uint wp; GetWindowThreadProcessId(h,out wp); if(wp!=pid||!IsWindowVisible(h)) return true; if(Regex.IsMatch(WindowTitle(h),titlePat,RegexOptions.IgnoreCase)){hit=true;return false;} return true; },IntPtr.Zero);
  return hit;
 }
 static bool Identity(string name,string path,uint pid,string pathPat,string titlePat) {
  bool generic=string.Equals(name,"java",StringComparison.OrdinalIgnoreCase)||string.Equals(name,"javaw",StringComparison.OrdinalIgnoreCase);
  bool pathOk=!string.IsNullOrEmpty(pathPat)&&!string.IsNullOrEmpty(path)&&Regex.IsMatch(path,pathPat,RegexOptions.IgnoreCase);
  bool titleOk=TitleMatch(pid,titlePat);
  if(generic) return pathOk||titleOk;
  if(string.IsNullOrEmpty(pathPat)||pathOk) return true;
  return titleOk;
 }
 static IntPtr FindWindow(uint pid,string titlePat) {
  IntPtr titled=IntPtr.Zero, main=IntPtr.Zero, any=IntPtr.Zero;
  EnumWindows(delegate(IntPtr h,IntPtr l){
   uint wp; GetWindowThreadProcessId(h,out wp); if(wp!=pid||!IsWindowVisible(h)) return true;
   if(any==IntPtr.Zero) any=h;
   string title=WindowTitle(h);
   if(!string.IsNullOrEmpty(titlePat)&&Regex.IsMatch(title,titlePat,RegexOptions.IgnoreCase)){
    if(titled==IntPtr.Zero) titled=h;
    if(title.IndexOf("Main@",StringComparison.OrdinalIgnoreCase)>=0){ main=h; return false; }
   }
   return true;
  },IntPtr.Zero);
  return main!=IntPtr.Zero?main:titled!=IntPtr.Zero?titled:any;
 }
 static void Focus(IntPtr h) {
  if(h==IntPtr.Zero) return;
  if(IsIconic(h)) ShowWindow(h,9);
  IntPtr fg=GetForegroundWindow(); uint pid; uint thread=GetWindowThreadProcessId(fg,out pid), me=GetCurrentThreadId();
  bool attached=thread!=0&&thread!=me&&AttachThreadInput(me,thread,true);
  try { BringWindowToTop(h); SetForegroundWindow(h); } finally { if(attached) AttachThreadInput(me,thread,false); }
 }
 static bool FindTarget(string[] names,string pattern,string titlePat,out uint pid,out IntPtr window) {
  pid=0; window=IntPtr.Zero;
  IntPtr fg=GetForegroundWindow(); uint fpid=0; if(fg!=IntPtr.Zero) GetWindowThreadProcessId(fg,out fpid);
  uint bestPid=0; IntPtr best=IntPtr.Zero; int bestScore=-1;
  foreach(Process p in Process.GetProcesses()) {
   try {
    string name=p.ProcessName; bool named=false;
    foreach(string n in names) if(string.Equals(n,name,StringComparison.OrdinalIgnoreCase)) { named=true; break; }
    if(!named) continue;
    uint id=(uint)p.Id; string path=ProcessPath(id);
    if(!Identity(name,path,id,pattern,titlePat)) continue;
    IntPtr w=FindWindow(id,titlePat); if(w==IntPtr.Zero) continue;
    int score=(id==fpid?4:0)+(TitleMatch(id,titlePat)?2:0)+(!string.IsNullOrEmpty(pattern)&&!string.IsNullOrEmpty(path)&&Regex.IsMatch(path,pattern,RegexOptions.IgnoreCase)?1:0);
    if(score>bestScore){ bestScore=score; bestPid=id; best=w; }
   } catch {}
  }
  if(best==IntPtr.Zero) return false;
  pid=bestPid; window=best; return true;
 }
 public static string Send(string[] names,string pattern,string titlePat,int key,int[] modifiers,long deadline) {
  if(DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()>deadline) return "expired";
  uint pid; IntPtr window;
  if(!FindTarget(names,pattern,titlePat,out pid,out window)) return "foreground";
  if(GetForegroundWindow()!=window) {
   Focus(window);
   for(int i=0;i<20 && GetForegroundWindow()!=window;i++) Thread.Sleep(25);
  }
  if(GetForegroundWindow()!=window) return "foreground";
  uint front; GetWindowThreadProcessId(window,out front); if(front!=pid) return "identity";
  string name; try { name=Process.GetProcessById((int)pid).ProcessName; } catch { return "foreground"; }
  string path=ProcessPath(pid);
  if(!Identity(name,path,pid,pattern,titlePat)) return "identity";
  foreach(int modifier in new[]{0x10,0x11,0x12,0x5b,0x5c}) if((GetAsyncKeyState(modifier)&0x8000)!=0) return "modifier";
  if(GetForegroundWindow()!=window || DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()>deadline) return "expired";
  var inputs=new INPUT[modifiers.Length*2+2]; int index=0;
  foreach(int modifier in modifiers) inputs[index++]=Key(modifier,false);
  inputs[index++]=Key(key,false); inputs[index++]=Key(key,true);
  for(int i=modifiers.Length-1;i>=0;i--) inputs[index++]=Key(modifiers[i],true);
  return SendInput((uint)inputs.Length,inputs,Marshal.SizeOf(typeof(INPUT)))==inputs.Length?"ok":"unconfirmed";
 }
}
'@
[Console]::WriteLine('{"ready":true}')
while($null -ne ($line=[Console]::ReadLine())){
 $data=$null
 try {
  $data=$line | ConvertFrom-Json
  $status=[TradingKeyboard]::Send([string[]]$data.selector.names,[string]$data.selector.path,[string]$data.selector.title,[int]$data.chord.key,[int[]]$data.chord.modifiers,[long]$data.deadline)
  [Console]::WriteLine((@{id=$data.id;status=$status} | ConvertTo-Json -Compress))
 } catch { $rid=0; try { $rid=[int]$data.id } catch { }; [Console]::WriteLine((@{id=$rid;status='unconfirmed'} | ConvertTo-Json -Compress)) }
}
`;

/** A warmed worker that focuses the verified trading window, then sends one chord. No queue, repeat-on-hold or automatic retry. */
export class TradingInput {
	#worker?: ChildProcessWithoutNullStreams;
	#ready = false;
	#sequence = 0;
	#pending?: { id: number; resolve: (result: PsResult) => void; timer: NodeJS.Timeout };
	constructor(readonly selector: AppSelector) {}
	warm(): void {
		if (this.#worker || process.env.WINTOOLKIT_DRYRUN === "1" || process.platform !== "win32") return;
		const bootstrap = "$s=[Console]::In.ReadLine(); & ([ScriptBlock]::Create([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($s))))";
		const worker = this.#worker = spawn("powershell.exe", ["-NoLogo", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-EncodedCommand", Buffer.from(bootstrap, "utf16le").toString("base64")], { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
		let buffer = "";
		worker.stdin.on("error", () => {}); worker.stderr.on("data", () => {});
		worker.stdout.on("data", (part: Buffer) => {
			buffer += part.toString("utf8");
			if (buffer.length > 4096) { worker.kill(); return; }
			let at;
			while ((at = buffer.indexOf("\n")) >= 0) {
				const line = buffer.slice(0, at); buffer = buffer.slice(at + 1);
				try {
					const response = JSON.parse(line);
					if (response.ready === true) this.#ready = true;
					else if (this.#pending && response.id === this.#pending.id) this.#finish(this.#result(response.status));
				} catch { /* only bounded protocol JSON is accepted */ }
			}
		});
		const lost = () => { if (this.#worker !== worker) return; this.#worker = undefined; this.#ready = false; this.#finish(this.#result("unconfirmed")); };
		worker.on("error", lost); worker.on("exit", lost);
		worker.stdin.write(Buffer.from(TRADING_INPUT_SCRIPT, "utf8").toString("base64") + "\n");
	}
	#result(status: string): PsResult {
		if (status === "ok") return { status: "ok", message: "App hotkey sent" };
		const messages: Record<string, string> = { foreground: "Open thinkorswim and try again", identity: "The trading app could not be verified", modifier: "Release keyboard modifiers and press again", expired: "Press expired; no hotkey was sent", unconfirmed: "Input result is unknown; check the app before pressing again" };
		return { status: "miss", message: messages[status] || "Trading input is unavailable" };
	}
	#finish(result: PsResult): void { const pending = this.#pending; if (!pending) return; this.#pending = undefined; clearTimeout(pending.timer); pending.resolve(result); }
	send(shortcut: string): Promise<PsResult> {
		const chord = tradingChord(shortcut);
		if (!chord) return Promise.resolve({ status: "miss", message: "Set one app hotkey, such as Ctrl+Alt+B or F8" });
		if (process.env.WINTOOLKIT_DRYRUN === "1" || process.platform !== "win32") {
			if (process.env.WINTOOLKIT_DRYRUN_LOG) appendFileSync(process.env.WINTOOLKIT_DRYRUN_LOG, JSON.stringify({ command: "trading-hotkey", data: { selector: this.selector, shortcut, chord } }) + "\n");
			return Promise.resolve({ status: "ok", message: "Trading hotkey simulated" });
		}
		this.warm();
		if (!this.#ready || !this.#worker) return Promise.resolve({ status: "miss", message: "Trading keyboard is starting; press again when ready" });
		if (this.#pending) return Promise.resolve({ status: "miss", message: "Previous key is still processing; this press was not queued" });
		return new Promise(resolve => {
			const id = ++this.#sequence;
			this.#pending = { id, resolve, timer: setTimeout(() => { this.#finish(this.#result("unconfirmed")); this.#worker?.kill(); }, 3000) };
			this.#worker!.stdin.write(JSON.stringify({ id, selector: this.selector, chord, deadline: Date.now() + 2000 }) + "\n");
		});
	}
	close(): void { this.#ready = false; this.#worker?.kill(); }
}
