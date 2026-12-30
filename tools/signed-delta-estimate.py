"""Read-only signed-manifest file-byte estimate; no network and no updater."""
import json,pathlib,hashlib,base64,sys

def read(d):
 d=pathlib.Path(d); f=d/'release.json'; b=f.read_bytes(); m=json.loads(b); out={}
 for cat in ('files','speech','images'):
  out[cat]={}
  for name,sha in m['payload'][cat].items():
   rel=pathlib.PurePosixPath(name)
   if rel.is_absolute() or ".." in rel.parts or "\\" in name or not name: raise ValueError("Unsafe manifest path")
   target=(d/name).resolve()
   if d.resolve() not in target.parents: raise ValueError("Material outside source root")
   raw=target.read_bytes(); actual=base64.b64encode(hashlib.sha256(raw).digest()).decode()
   if actual!=sha: raise ValueError(f'File hash mismatch {m["payload"]["version"]} {name}')
   out[cat][name]=(sha,len(raw))
 return m['payload']['version'],len(b),out

def estimate(a,b):
 av,_,am=read(a); bv,manifest,bm=read(b); cats={}
 for cat in bm:
  old,new=am[cat],bm[cat];diff={p:v for p,v in new.items() if p not in old or old[p][0]!=v[0]};removed=set(old)-set(new);same=set(new)-set(diff)
  cats[cat]={'full_files':len(new),'full_bytes':sum(v[1] for v in new.values()),'changed_new_files':len(diff),'changed_new_bytes':sum(v[1] for v in diff.values()),'removed_paths':len(removed),'same_path_sha_files':len(same),'reusable_bytes_assuming_all_preexisting_verified':sum(new[p][1] for p in same)}
 core=cats['files']; full=core['full_bytes']+manifest; delta=core['changed_new_bytes']+manifest
 return {'from':av,'to':bv,'target_manifest_bytes':manifest,'categories':cats,'core_full_file_bytes_including_manifest':full,'hypothetical_verified_reuse_delta_file_bytes_including_manifest':delta,'upper_bound_hypothetical_core_file_byte_reduction':round(100*(full-delta)/full,2),'actual_network_savings_measured':False,'actual_delta_updater_implemented':False,'notes':'Counts uncompressed signed file bytes from exact trees (including SW as listed); excludes headers, transfer coding, HTTP caches, retries, missing/evicted source cache, verification overhead. Optional categories only upper-bound reuse if every previous asset exists and verifies. Existing SW still install all CORE.'}

if __name__=='__main__':
 if len(sys.argv)!=3:raise SystemExit('usage: delta_estimate.py OLD_ROOT NEW_ROOT')
 print(json.dumps(estimate(*sys.argv[1:]),indent=2,ensure_ascii=False))
