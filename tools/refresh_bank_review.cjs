"use strict";
// Provenance-preserving refresher, NOT a new map generator or expert review.
// Source: signed 2026.12.27.1 commit af604b3e0e6ad0ab9d60279587f7ed849b706b65.
// Map introduced in signed 2026.12.29.6 commit 577352e2faafb844a08f27842571c092d42ea37f.
// All 75 inputs and the map payloads were checked byte-for-byte against both
// those trusted Git objects and the release 2026.12.30.7 checkout. This helper
// rotates the release label. After the QA translation and typography fixes,
// tools/rebuild_bank_review.cjs regenerated the technical map from the current
// banks. sourceHashes and mapHashes below match that rebuilt map.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const sourceHashes=Object.freeze({
  "en/scenarios/bank.json": "1TskoJ671eAkFafovt2ZSzS70XBsIh7wvPFQhqgYRDs=",
  "en/scenarios/index.json": "drPyETvekq8bGm7tC/iKff939bSGoyIJVpb6ik5uiro=",
  "en/tests/index.json": "fZmOG0Y9DdUPMK4LzMOXRBvrgNhXumUhvu6pGA/TOkQ=",
  "en/tests/test-01-obiazannosti.json": "riQuHVtPZNquzdY80e3TFRpZSAa8HNSdK8b1jvyAOZE=",
  "en/tests/test-02-algoritm.json": "ykGQQWfH2lr6HSKgxrVk6iDkYllvT8wFDHHUC9e0hjM=",
  "en/tests/test-03-slr-and.json": "3YviHnRXZXPOkYvMqFeMAu53TzwNEj92sIZftM8m2LI=",
  "en/tests/test-04-krovotecheniya.json": "BHbQJrhljg7KYgVTB3dNk5/2De+vm93fIkds9IIatO8=",
  "en/tests/test-05-situacii.json": "GUMR1sm7OW0bpd5UdZwoSPZQ8RpY2NV4IiidusCmz8A=",
  "en/tests/topic-01.json": "3vSx/T3t4QQqjHKFF9PP9KtlTZpUXn+oxkq9RZnUUUI=",
  "en/tests/topic-02.json": "tcd+QTEs04UUpr5lt//278GDBetUJVYUlVrzv4oRF9A=",
  "en/tests/topic-03.json": "Z3sRjYDyN/dforolx7hOBrDegf+duTy181FDNiwLtvc=",
  "en/tests/topic-04.json": "cMAJS02vXjNNwtEOnF/pJfKgCeZMPr2jC5kGHaNtgSg=",
  "en/tests/topic-05.json": "z0gFR+X++oDqz/bRy0SWOp46peeOAKmW8ATG8mUZXsQ=",
  "en/tests/topic-06.json": "5M29BUBGyg3IWvrTpJwc9F5vdv4aQbfdu9owTQAeH/s=",
  "en/tests/topic-07.json": "1j5yMcTcp4rWBQasUa1/wfJKFByMDWPiGqoKl7h/9D8=",
  "en/tests/topic-08.json": "QynuJnn8Bhxa+K5xtaXGBP4VqF/fCFyC/2+iiEIyDUo=",
  "en/tests/topic-09.json": "MCNKjAw/HoaZ4LdC5/bXWXZlrObfqlMniFLlwTrTDO0=",
  "en/tests/topic-10.json": "wR/kcImovjBOkPjyNyf8d/H3GdimHoVKgkRDefqGbVI=",
  "en/tests/topic-11.json": "UA3ppws6j8RHJwEMxdrXvLWYlrU2gX/l8ULgq70Unjw=",
  "en/tests/topic-12.json": "Xiq/9P1CKXeWOhUKMMPpNfy8zVLL+fuQYwGRySq2+aA=",
  "en/tests/topic-13.json": "lfkKmgIwVznzukNOP3X5YkdAOJzZ81c1t6/t8euvuJI=",
  "en/tests/topic-14.json": "6q0s7WtJ7gz9OwdZ0aPNgflDrOnUMX/GkcFPZShK0Vc=",
  "en/tests/topic-15.json": "LrYqgkA+slcCW03xXOQgiFpxkqsUoymay6lcP/kMMF4=",
  "en/tests/topic-16.json": "4S/fOVrOYiP14k9qHrVkBiGiR5erlPz1Pkn2fcmYSv0=",
  "js/question-bank.js": "8mL1vZxitCB/B3r0XXst7guYNYATx3BsSS5Bw8BncMU=",
  "js/scenario-keys.js": "pZv1k7H2SiLX44/5XYXAOHOwZgmdhyenBnRAELMDA8U=",
  "js/scenario-routes.js": "eDg+GCzxMYPi9OuEMSvqPqEhIJz5GSzu2zZdf01YoUw=",
  "scenarios/bank.json": "0jVMyd+sf4npdbtq76LX3qCJwxujRh9uV5s44eE8w7A=",
  "scenarios/index.json": "lfXavCeZP3kYpKdJL8DhZVf6KiBW5R+ni/A7IzH7Xro=",
  "tests/index.json": "qADoPVSLSJ9LRzF/4Wy//ytYazGVFyiBW21TSyXwRS0=",
  "tests/test-01-obiazannosti.json": "6J5xdQm57jC9PucGxe+VwC2uzclMCsos496LB6M77Bo=",
  "tests/test-02-algoritm.json": "DTm3OJC6j7V6EFllsiM6U1aotGUtK4MvgXd+dc8cWVs=",
  "tests/test-03-slr-and.json": "Stg+sToiP8ZG7+Kes8UvjZwHdMFjDbeEm3JZ8E3h/ks=",
  "tests/test-04-krovotecheniya.json": "dANcxO9LGA2YgZ+EBaDnXQ/VwVh4kALGaIqra5T5mco=",
  "tests/test-05-situacii.json": "Lno8acVFodnkpuQoXefp+zsu8RpVHJRCx3w8cNWg20g=",
  "tests/topic-01.json": "NTirWXOmwJM2guJmEHWqJ3ndEANOwNOHfMrxyiwN+bE=",
  "tests/topic-02.json": "RwuAHaL79k9lBeFAy8Q9Y/93xk0Q0m5u14oaIyDhDeg=",
  "tests/topic-03.json": "hvUKFcmYQ3DfopUEjHoFgf+SE62cya5hzJaX7/lapO4=",
  "tests/topic-04.json": "n8b0oMIRpjyaE1LNYvRGgO6m+ZZxgzqEB9nObz4XWpo=",
  "tests/topic-05.json": "+KIqPKxFJDZ0HZDLhzlRc/LjIjV51FjiyV44fWZyReU=",
  "tests/topic-06.json": "t/pb4KqhhESxwBAGlqR2tpZbmoXX/qkXAgMOZ91cook=",
  "tests/topic-07.json": "Cj3qXcgpT/63AhnIMGz59MYQaZ59AziUF1MkHRjth7w=",
  "tests/topic-08.json": "OLLfw23zC2DLMWouwbeQ2660UTK47pzN8zjimQ5tNvU=",
  "tests/topic-09.json": "V8U+FaoBrNHfqtCsPGngPjM7kol1yKDpAjea6ikyGhQ=",
  "tests/topic-10.json": "tZb+gSBOBCAhCcF5HtbcEZKBrSGCojzGeKqbsm/Dq/8=",
  "tests/topic-11.json": "+KoCHXwuCK72z7bOSkt0isU4pRDwV9w8sWs9wEMcHDg=",
  "tests/topic-12.json": "BSH8ySfN1PMEoqM4r87VCyvW+z5Fs22yl+/pd+clR7A=",
  "tests/topic-13.json": "DwE1uWOlJeZZfFj+bpSZS+QUVZgs75ksfIqBjghJj1I=",
  "tests/topic-14.json": "uT2vyrS6TS25Sgevx8D2G1WLT10jid3unoP+n0ZfnlU=",
  "tests/topic-15.json": "OFjHkAeKjQZ/YL/J3tCcE8lUUt75Kr6YM8fGoSutj2s=",
  "tests/topic-16.json": "5/HruuIA4rynhA5E20rO3HXlaKTpRFpk4TJEKvk8+qE=",
  "zh/scenarios/bank.json": "QJOl5CCYKwaCupWuiVD234C76tIsooCaSKA3snXbdG8=",
  "zh/scenarios/index.json": "/THIUgoSL0GZh8eVDyI+dJn8nMOdbbGV9euisiozxmA=",
  "zh/tests/index.json": "bvlUmBxkyPzhEy4UQhSk+ajwpduxcZFJsLnsO9APNNw=",
  "zh/tests/test-01-obiazannosti.json": "2aekdAX4t0Zzkr5b+I2sGn28uLlv7hfrQuRb4eksmWc=",
  "zh/tests/test-02-algoritm.json": "phqTd2472xWJISAcQZdJ+gdaPp4lfCa7HbCJCTj/2Lw=",
  "zh/tests/test-03-slr-and.json": "bEdkgUNVBgMJh5jR+1wJUa3TFvZHOjnm3Yp/RfP3ai0=",
  "zh/tests/test-04-krovotecheniya.json": "ZYmN/i0duFwC3R5y38a1bwKA03vZqH4Hc06/4/fGif0=",
  "zh/tests/test-05-situacii.json": "A1jFbp8rWEIjcW8/h5stNIeFgoFcun0Tqg4epRSScTk=",
  "zh/tests/topic-01.json": "JX3Xjfyfy0okZSZlETQr9VV0RUHAJHbvOMfdyIbkU2I=",
  "zh/tests/topic-02.json": "iSvMj6uPpLZgd24RxGXmXr9tBU7XWCmXwUUzgrEwYEw=",
  "zh/tests/topic-03.json": "bag9w4ngOZPX3ICxoXz56YAfY4Upc/5ypyXGBbBTbrQ=",
  "zh/tests/topic-04.json": "iMHQpJEb2P11A3roM4T/uDdyjqY+12iuCiqvy9KoVTU=",
  "zh/tests/topic-05.json": "vn7g9R0Qph1+lXj4afm1WrdlIHtwFG6/IjdAv4cLsPQ=",
  "zh/tests/topic-06.json": "HNoWHzxgspv6bE1plMNnKTrBCVsM22TKYZmWGxRCsX8=",
  "zh/tests/topic-07.json": "YbNOFpw42vNcRIVfID9bEKctdLbJ/7qAOM3phVaGcwk=",
  "zh/tests/topic-08.json": "woe5E3mwnMQeV/lzuKV1q4WuVFNai/4/ePwRWZjhS/o=",
  "zh/tests/topic-09.json": "lp3Qwok1rh2t1MnFvmxr4hiMclJy0/PMoAkBEVOPhgE=",
  "zh/tests/topic-10.json": "FE6tPN871ULRM3LcI8wXYteAk3GOv6AqN8kRDe/n7JU=",
  "zh/tests/topic-11.json": "1qluaHXL8Los64emNSLNprhypQkiqusPB4TM+VDH/fY=",
  "zh/tests/topic-12.json": "+I4kECjcDMA5rnijtNMVMv3nmrVLdNowh1sKH/5+Ia4=",
  "zh/tests/topic-13.json": "FqnoMFdb27xB3hOThcG89mr6xnAuMSV1PMQoca6a8PA=",
  "zh/tests/topic-14.json": "GUa7K2OjPt/ZuEf3MSS6KESVIx/O59XRN2kZLH2Moiw=",
  "zh/tests/topic-15.json": "jBzXpmA3Adjaj1GO6gcy88a44qnsP0QztLT5muB5Ytg=",
  "zh/tests/topic-16.json": "sy6XbD6ulgWJmDKsjbZjDi0NNAyMh/1FrDL3Usikoqo="
});
const mapHashes=Object.freeze({
  "ru": "XEO9GCJi7563+H1C78VtCWCvERIhMWJsnn7naFyDCJg=",
  "en": "SP004IVmRNLwzlQ6M4t8NC5R2YgGjZNkXzaq6nuXDKw=",
  "zh": "tTehBtlTu+lu2NeG7D3Ex0umFuxDR4YrqoyqfH8cr9M="
});
const inputPath=p=>/(?:^|\/)tests\/.*\.json$|(?:^|\/)scenarios\/(?:bank|index)\.json$|js\/(?:scenario-routes|scenario-keys|question-bank)\.js$/.test(p);
const digest=raw=>crypto.createHash('sha256').update(raw).digest('base64');
function material(root,signedNames,version){
  assert.match(version,/^\d{4}\.\d{2}\.\d{2}\.\d{1,4}$/);
  assert.deepEqual(signedNames.filter(inputPath).sort(),Object.keys(sourceHashes).sort(), 'Bank map source set changed; rebuild from source before signing');
  for(const [file,hash] of Object.entries(sourceHashes))assert.equal(digest(fs.readFileSync(path.join(root,file))),hash,'Bank map source changed: '+file+'; rebuild from source before signing');
  const maps=[];
  for(const [lang,hash] of Object.entries(mapHashes)){
    const file='data/bank-review/'+lang+'.json';assert.ok(signedNames.includes(file));
    const raw=fs.readFileSync(path.join(root,file),'utf8'),map=JSON.parse(raw);
    assert.equal(raw,JSON.stringify(map)+'\n','Bank map encoding or duplicate members changed: '+file);
    assert.equal(map.schema,1);assert.equal(map.language,lang);assert.match(map.release,/^\d{4}\.\d{2}\.\d{2}\.\d{1,4}$/);
    map.release='';assert.equal(digest(JSON.stringify(map)+'\n'),hash,'Bank map technical metadata changed: '+file+'; regenerate and review provenance');
    map.release=version;maps.push({file,raw,next:JSON.stringify(map)+'\n'});
  }
  return maps;
}
function refresh(root,names,version){for(const m of material(root,names,version))if(m.raw!==m.next)fs.writeFileSync(path.join(root,m.file),m.next);}
function verify(root,names,version){for(const m of material(root,names,version))assert.equal(m.raw===m.next,true,'Bank map release does not match signed release: '+m.file);}
module.exports={refresh,verify};
