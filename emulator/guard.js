// Shared decision boundary. No user text is part of the evaluation payload.
// The host owns the action, authority and trusted adapter. A browser cannot
// supply the authorization or promote a pending decision into an ALLOW.
export async function guardedStep({guard, request, run, current=()=>true}) {
  const blocked = {decision:'DENY', reason:'unavailable'}
  if (!current()) return blocked
  const frozen = Object.freeze({...request})
  let permit
  try { permit = await guard.evaluate(frozen) } catch { return blocked }
  if (!current() || !permit) return blocked
  if (permit.decision!=='ALLOW') {
    return {decision:permit.decision==='NEEDS_APPROVAL' ? 'NEEDS_APPROVAL' : 'DENY',
      reason:permit.reason || 'restricted'}
  }
  if (!permit.authorisationId || typeof permit.authorisationId!=='string') return blocked
  const value = await run()
  // Never retry an effect if record/verification is uncertain.
  let recorded=false, verified=false
  try {
    const receipt = await guard.record(frozen,permit)
    recorded = !!receipt?.id && receipt.authorisation === permit.authorisationId
    if (recorded && receipt.evidenceLinked===true && receipt.evidenceId &&
        receipt.evidenceId===permit.ledger?.id && receipt.requestId===permit.ledger?.requestId) {
      const proof=await guard.verify(receipt.evidenceId)
      verified=proof?.valid===true && proof.decision==='ALLOW' &&
        proof.recordId===receipt.evidenceId && proof.requestId===receipt.requestId &&
        !!proof.computed && proof.stored===proof.computed && proof.computed===permit.ledger.digest
    }
  } catch { /* preserve completed work without claiming a verified receipt */ }
  return {decision:'ALLOW',value,recorded,verified}
}
