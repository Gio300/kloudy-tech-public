import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {interlink} from './connector.mjs'

// The provider token never appears in the command line, output logs or website.
// Only run in the trusted local listener. The sealed session belongs to this user.
async function readToken() {
  if(process.platform!=='win32') throw Error('Windows user session required')
  const command = [
    "$ErrorActionPreference='Stop'",
    "$p=Join-Path $env:LOCALAPPDATA 'Kloudy/Interlink/session.dpapi'",
    "$s=ConvertTo-SecureString -String ([IO.File]::ReadAllText($p))",
    "[Console]::Out.Write([Net.NetworkCredential]::new('', $s).Password)"
  ].join(';')
  try {
    const {stdout}=await promisify(execFile)('pwsh.exe',['-NoProfile','-NonInteractive','-Command',command],
      {windowsHide:true,timeout:6000,maxBuffer:32768})
    return stdout
  } catch {throw Error('Open the local Interlink enrollment utility first.')}
}
export function windowsGuard(){return interlink({readToken})}
