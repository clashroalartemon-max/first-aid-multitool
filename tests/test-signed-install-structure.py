"""Static regression sentinels; actual install invariants are also browser-tested."""
from pathlib import Path
import importlib.util

root = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('validator', root / 'tools/validate_site.py')
v = importlib.util.module_from_spec(spec)
spec.loader.exec_module(v)
source = (root / 'sw.js').read_text(encoding='utf-8-sig')

def change_once(s,a,b):
 assert s.count(a)==1,(a,s.count(a));return s.replace(a,b,1)
def install_mut(s,a,b):
 start=s.index('self.addEventListener("install",');end=s.index('self.addEventListener("activate",',start);part=s[start:end];return s[:start]+change_once(part,a,b)+s[end:]
mutations={
 'base':source,
 'missing_verified_manifest_install':install_mut(source,'const files=await verifiedManifest(response.clone());','const files=(await response.clone().json()).payload.files;'),
 'missing_complete_target_call':install_mut(source,'await completeTarget(cache,files);','void cache;'),
 'manifest_before_readback':install_mut(source,'await completeTarget(cache,files);\n      // Verified manifest is readiness record and is written last.\n      await cache.put(manifestURL,response);','await cache.put(manifestURL,response);\n      await completeTarget(cache,files);'),
 'missing_manifest_readback':install_mut(source,'await exactManifestRecord(cache,expectedManifestDigest);','void expectedManifestDigest;'),
 'missing_exact_keys_final':install_mut(source,'await exactTargetKeys(cache,true);','void cache;'),
 'premature_skip_waiting':install_mut(source,'const expected=[...paths];','await self.skipWaiting();\n      const expected=[...paths];'),
 'skip_one_core_entry':install_mut(source,'const expected=[...paths];','const expected=[...paths]; expected.pop();'),
 'missing_batch_failure_throw':install_mut(source,'if(outcomes.some(x=>x.status==="rejected"))throw Error("Failed target cache batch");','if(outcomes.some(x=>x.status==="rejected")){}'),
 'missing_fresh_hash_check':change_once(source,'if(!await hashMatches(fresh,path,files))throw Error("Unverified target asset");','void fresh;'),
 'ignored_fresh_hash_check':change_once(source,'if(!await hashMatches(fresh,path,files))throw Error("Unverified target asset");','await hashMatches(fresh,path,files);'),
 'missing_readback_failure_throw':change_once(source,'if(checks.some(x=>!x))throw Error("Incomplete verified target cache");','if(checks.some(x=>!x)){}'),
 'empty_readback_plan':change_once(source,'const expected=[...paths,...optionals];','const expected=[];'),
 'signature_verified_but_not_enforced':change_once(source,'if (!verified) throw Error("Invalid signature");','void verified;'),
 'missing_same_key_complete_check':install_mut(source,'await completeTarget(existing,files,true,true);','void existing;'),
 'legacy_comment_bypass':install_mut(source,'await completeTarget(cache,files);','// cache.addAll(requests)\n      void cache;'),
}
def replace_helper(code, opening, next_marker, replacement):
    a = code.index(opening)
    b = code.index(next_marker, a)
    return code[:a] + replacement + "\n" + code[b:]

mutations['hash_helper_always_true'] = replace_helper(source, 'const hashMatches=', 'async function fetchInstallAsset(', 'const hashMatches=async()=>true;')
mutations['exact_keys_helper_empty'] = replace_helper(source, 'async function exactTargetKeys(', 'async function completeTarget(', 'async function exactTargetKeys(){return [];}')
mutations['manifest_readback_helper_empty'] = replace_helper(source, 'async function exactManifestRecord(', '// The existing same-key store', 'async function exactManifestRecord(){}')

for name, text in mutations.items():
    accepted = v.complete_install_contract(text)
    assert accepted == (name == 'base'), (name, accepted)
print(f'Signed install structural contract: valid source and {len(mutations)-1} negative mutations PASS; runtime exact browser cache acceptance is separate.')
