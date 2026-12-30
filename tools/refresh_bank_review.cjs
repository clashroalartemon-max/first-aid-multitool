"use strict";
// Provenance-preserving refresher, NOT a new map generator or expert review.
// Source: signed 2026.12.27.1 commit af604b3e0e6ad0ab9d60279587f7ed849b706b65.
// Map introduced in signed 2026.12.29.6 commit 577352e2faafb844a08f27842571c092d42ea37f.
// All 75 inputs and the map payloads were checked byte-for-byte against both
// those trusted Git objects and the release 2026.12.30.7 checkout. This helper
// can only rotate the release label of that unchanged technical map. If source
// or derived map changes, signing must stop until a reproducible map is made
// and its provenance separately reviewed. No assessment/medical content edits.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const sourceHashes=Object.freeze({
  "en/scenarios/bank.json": "+CHWuORKW+Zh+3C410+uL19WvvFbMVTDinx+abV1AC4=",
  "en/scenarios/index.json": "drPyETvekq8bGm7tC/iKff939bSGoyIJVpb6ik5uiro=",
  "en/tests/index.json": "fZmOG0Y9DdUPMK4LzMOXRBvrgNhXumUhvu6pGA/TOkQ=",
  "en/tests/test-01-obiazannosti.json": "4+SeanWgiiYTZXCNn3SuvvWhJy9tnwkUfJFHQQ1pqlI=",
  "en/tests/test-02-algoritm.json": "ykGQQWfH2lr6HSKgxrVk6iDkYllvT8wFDHHUC9e0hjM=",
  "en/tests/test-03-slr-and.json": "1YnyKFfbhjGFOYIbv5bI4LC9buyWwEj+w7MV6xam3WQ=",
  "en/tests/test-04-krovotecheniya.json": "BHbQJrhljg7KYgVTB3dNk5/2De+vm93fIkds9IIatO8=",
  "en/tests/test-05-situacii.json": "EFNqNb85cXxd7z6FcQl2xQmyckhS9Vz69h18X8znvhc=",
  "en/tests/topic-01.json": "3vSx/T3t4QQqjHKFF9PP9KtlTZpUXn+oxkq9RZnUUUI=",
  "en/tests/topic-02.json": "bFKOUUgi6rkYvaO5Juo/LN72Ue9HepzYjpx8UzAziig=",
  "en/tests/topic-03.json": "79YHDPOq9n9DckefL6fFCZJb18w098epDVJ9tNbnhfU=",
  "en/tests/topic-04.json": "rH0Fmne2c6wsAcPov6DNoJ/2Zi9ZsNB2yCtHwIQSxQE=",
  "en/tests/topic-05.json": "z0gFR+X++oDqz/bRy0SWOp46peeOAKmW8ATG8mUZXsQ=",
  "en/tests/topic-06.json": "W16XkwyrtV7ZmbS0Eab0sFiBvorsXzJ1k53P+ymxvnI=",
  "en/tests/topic-07.json": "1j5yMcTcp4rWBQasUa1/wfJKFByMDWPiGqoKl7h/9D8=",
  "en/tests/topic-08.json": "QynuJnn8Bhxa+K5xtaXGBP4VqF/fCFyC/2+iiEIyDUo=",
  "en/tests/topic-09.json": "MCNKjAw/HoaZ4LdC5/bXWXZlrObfqlMniFLlwTrTDO0=",
  "en/tests/topic-10.json": "wR/kcImovjBOkPjyNyf8d/H3GdimHoVKgkRDefqGbVI=",
  "en/tests/topic-11.json": "WiCdEW5S0LQ06moMsv1HFD3m+vTB63HMnJn2nqzFSG0=",
  "en/tests/topic-12.json": "Xiq/9P1CKXeWOhUKMMPpNfy8zVLL+fuQYwGRySq2+aA=",
  "en/tests/topic-13.json": "M5YHLSpby/Iv7vlKeXOhW9tM95DMa9yJUCxLhw6kjjE=",
  "en/tests/topic-14.json": "0BIkKIYeIjnng5GtzJETEens4yUsM7uqGuaPlX+K5/Y=",
  "en/tests/topic-15.json": "LrYqgkA+slcCW03xXOQgiFpxkqsUoymay6lcP/kMMF4=",
  "en/tests/topic-16.json": "SIqQq+LWD+J7HMkdc5O+JB9tR+ZMxqZLUwmZT8xQHTM=",
  "js/question-bank.js": "8mL1vZxitCB/B3r0XXst7guYNYATx3BsSS5Bw8BncMU=",
  "js/scenario-keys.js": "pZv1k7H2SiLX44/5XYXAOHOwZgmdhyenBnRAELMDA8U=",
  "js/scenario-routes.js": "eDg+GCzxMYPi9OuEMSvqPqEhIJz5GSzu2zZdf01YoUw=",
  "scenarios/bank.json": "Z9V1tRzRBGNRE+aPiEv3/TWKQHnUCjsPDMLKx42IaD8=",
  "scenarios/index.json": "lfXavCeZP3kYpKdJL8DhZVf6KiBW5R+ni/A7IzH7Xro=",
  "tests/index.json": "qADoPVSLSJ9LRzF/4Wy//ytYazGVFyiBW21TSyXwRS0=",
  "tests/test-01-obiazannosti.json": "6J5xdQm57jC9PucGxe+VwC2uzclMCsos496LB6M77Bo=",
  "tests/test-02-algoritm.json": "o96u932t9PvVqzgznHmp3cjDcH5InoF9WvNc8x8CTRQ=",
  "tests/test-03-slr-and.json": "lo86Ad3DTxDlSP5mfhxvb/ae4tPYH8RTjAYzajft8Fs=",
  "tests/test-04-krovotecheniya.json": "dANcxO9LGA2YgZ+EBaDnXQ/VwVh4kALGaIqra5T5mco=",
  "tests/test-05-situacii.json": "Jcx/EEiUhcEZ9gEBSir4cnvLIqjubB9ats/AFZs+5MM=",
  "tests/topic-01.json": "NTirWXOmwJM2guJmEHWqJ3ndEANOwNOHfMrxyiwN+bE=",
  "tests/topic-02.json": "RwuAHaL79k9lBeFAy8Q9Y/93xk0Q0m5u14oaIyDhDeg=",
  "tests/topic-03.json": "hvUKFcmYQ3DfopUEjHoFgf+SE62cya5hzJaX7/lapO4=",
  "tests/topic-04.json": "n8b0oMIRpjyaE1LNYvRGgO6m+ZZxgzqEB9nObz4XWpo=",
  "tests/topic-05.json": "+KIqPKxFJDZ0HZDLhzlRc/LjIjV51FjiyV44fWZyReU=",
  "tests/topic-06.json": "t/pb4KqhhESxwBAGlqR2tpZbmoXX/qkXAgMOZ91cook=",
  "tests/topic-07.json": "TG6bJl1rPmgIIyEaWqfIsHTXG1Met99edJ0A5y07k6E=",
  "tests/topic-08.json": "OLLfw23zC2DLMWouwbeQ2660UTK47pzN8zjimQ5tNvU=",
  "tests/topic-09.json": "V8U+FaoBrNHfqtCsPGngPjM7kol1yKDpAjea6ikyGhQ=",
  "tests/topic-10.json": "tZb+gSBOBCAhCcF5HtbcEZKBrSGCojzGeKqbsm/Dq/8=",
  "tests/topic-11.json": "+KoCHXwuCK72z7bOSkt0isU4pRDwV9w8sWs9wEMcHDg=",
  "tests/topic-12.json": "BSH8ySfN1PMEoqM4r87VCyvW+z5Fs22yl+/pd+clR7A=",
  "tests/topic-13.json": "DwE1uWOlJeZZfFj+bpSZS+QUVZgs75ksfIqBjghJj1I=",
  "tests/topic-14.json": "9imU3X8F/QyHA0Lw4Ngddzfu9H9iTjVaM3+gIGm9u8g=",
  "tests/topic-15.json": "OFjHkAeKjQZ/YL/J3tCcE8lUUt75Kr6YM8fGoSutj2s=",
  "tests/topic-16.json": "5/HruuIA4rynhA5E20rO3HXlaKTpRFpk4TJEKvk8+qE=",
  "zh/scenarios/bank.json": "6WEE0ivLlJ4LIIuaRfhvDk3NjF3zmUxz2SE/DRscD5E=",
  "zh/scenarios/index.json": "xEWBS+C0tuYM6sTGLIqBgYkp8OXo0pofpMrAwtLLerA=",
  "zh/tests/index.json": "bvlUmBxkyPzhEy4UQhSk+ajwpduxcZFJsLnsO9APNNw=",
  "zh/tests/test-01-obiazannosti.json": "OM2Jv2LTtWEnu/TUwjCJk9WRERIMmOIc3oOaLuNzru8=",
  "zh/tests/test-02-algoritm.json": "phqTd2472xWJISAcQZdJ+gdaPp4lfCa7HbCJCTj/2Lw=",
  "zh/tests/test-03-slr-and.json": "bEdkgUNVBgMJh5jR+1wJUa3TFvZHOjnm3Yp/RfP3ai0=",
  "zh/tests/test-04-krovotecheniya.json": "ZYmN/i0duFwC3R5y38a1bwKA03vZqH4Hc06/4/fGif0=",
  "zh/tests/test-05-situacii.json": "A1jFbp8rWEIjcW8/h5stNIeFgoFcun0Tqg4epRSScTk=",
  "zh/tests/topic-01.json": "JX3Xjfyfy0okZSZlETQr9VV0RUHAJHbvOMfdyIbkU2I=",
  "zh/tests/topic-02.json": "iSvMj6uPpLZgd24RxGXmXr9tBU7XWCmXwUUzgrEwYEw=",
  "zh/tests/topic-03.json": "5BcKX/+zC9n3Sz5fh2rfC9RY9qb70TBgEYAgACYOs0o=",
  "zh/tests/topic-04.json": "rcx/CHvlHrTwE/hEMpkQBPOrJv+nLLBnvrKaRnWB9N8=",
  "zh/tests/topic-05.json": "vn7g9R0Qph1+lXj4afm1WrdlIHtwFG6/IjdAv4cLsPQ=",
  "zh/tests/topic-06.json": "XuSMfUtunpOA3FxhJjIz0lf5YhxrbYs/sKdYjm15fb4=",
  "zh/tests/topic-07.json": "dNFMQK3DmfpS8om30Rs+d4Rtlom/TH2iYwfx+kVvDvM=",
  "zh/tests/topic-08.json": "JtkzigoqovX2Z068V9JCcvO6oqFvI7FKyMANmxm2phI=",
  "zh/tests/topic-09.json": "MoG6mixB3E0WNO/cHvQQpuDyUTHG5rxBnmzVQXi6XlU=",
  "zh/tests/topic-10.json": "sGcFn2aBP0jHl9lNwJn14N9T3c70MkepN2gDSkdS72s=",
  "zh/tests/topic-11.json": "lwc5BcL9gFBsVvQg/PqneV17mtFuwag4o8dU9iy4fMs=",
  "zh/tests/topic-12.json": "B26MNiHji+FkBW+qvATON75BnTB3C9uEB+V97hUEQzw=",
  "zh/tests/topic-13.json": "Jp1BduzP1YCCSRw74br6i8tMQZc2EtpaIDpczs7w68o=",
  "zh/tests/topic-14.json": "lgHPbnpTHWSPSCQ58PVlmZ///r55PmhTjzHZ11wPbmo=",
  "zh/tests/topic-15.json": "SAHyCgjAXeKhvVmiUt0oMJvWpHL/ZGi0ojFWcEc7Q5I=",
  "zh/tests/topic-16.json": "SXOG5zi4YbuwhtEETPP/M8BZnP+J8kAy3b+nIbFUd1k="
});
const mapHashes=Object.freeze({
  "ru": "tT4LPnnNixt1KE1oRG1RVTEIoaGwt0g6C2c3tqGzb4s=",
  "en": "RHZ3NOvzi7XjO2mAEcre2wdohQfpxQIxQQ9YCreDAG0=",
  "zh": "obn4Z794tIKUVvJT10qU/cVzxd7xFpzzWsX19j3cJwU="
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
