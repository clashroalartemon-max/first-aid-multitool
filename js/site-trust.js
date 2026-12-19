/* Release pin and data allowlist refreshed by tools/release.cjs. */
(function(){
  "use strict";
  const publicKey = "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE4SHlV/7v7yKReipVr3YQJku6HE4oXGZzwbbU1gJMll3RgjRe23aeXnLw2DZo6LsPANQsl6Q1RhNCa8N1rgi0JQ==";
  const hashes = {"data/algorithm.json":"sha256-TYGtoh9QO9BGvmgnKP6Jl9UljQrHoHRsNP2dPowweGc=","data/faq.json":"sha256-ag222iHMJgJvD6k+z923x98plBb/1vDeEKTwkLr7y/I=","data/glossary.json":"sha256-7CqJPpbp3OWzJMpxoBdgG+/PgziO4vyWwxLo5iElW3Q=","data/international-sources.json":"sha256-Qhs0BLpIoDxr5Xc7ADjsjaoPeiyqFuUw9COxQGwG+qQ=","data/legal-audit-2026-12-18.json":"sha256-CtZaKtR4o3rWTHch+0R/lSABMuLRVVNkqrwkMaFvbYk=","data/medical-review.json":"sha256-rlXaBu0QujYGD/f9ZMyBYcxZLSycl51/XCLODka9A74=","data/method-index.json":"sha256-HiL+854cXnWv4IQsH+nQFr134+jcS/XyduEOLKgLJqk=","data/method/m01-pravovye-osnovy.json":"sha256-se5pFEuoFOaXAlQs4F4P/k3ncgP+21Lc6V9S4tX7R18=","data/method/m02-osmotr-obstanovki.json":"sha256-Qe49Tn3FAT88EtUDvnLFbCJepiGKBgd2Q1K45dN1To4=","data/method/m03-krovotecheniya.json":"sha256-4IWwGaHpIoWnieJEBDeYMGYKnkj+CsUcIbsRSqYmQYk=","data/method/m04-slr.json":"sha256-vthVsVbcV57P4ik2XOGqiP/ka7tJJlLHj12ih/1nFZk=","data/method/m05-and.json":"sha256-KUSAIPpPscs6erwgMYBi40pPekfB1GQpSVsGEZ0mcXg=","data/method/m06-ustoychivoe-polozhenie.json":"sha256-7pDISH5vPgz7rAcQQAStE1YEy1xf8iEJjS6lApOzLrI=","data/method/m07-inorodnoe-telo.json":"sha256-aj6Kakq/eOv+6ss1sVcA5Fjkbh7ykMCqX+BAYBquPcQ=","data/method/m08-ozhogi.json":"sha256-tkeY/ZQlMFkZRt10tKaxDBZ6TRSanN87Gx55SrgQxj4=","data/method/m09-pereohlazhdenie.json":"sha256-zapP6IEjjEI6GnljvDLAvJeVblXawHxqAUOyE98aBWI=","data/method/m10-otravleniya.json":"sha256-aQQqM7QuG6y+m7JCBudFsHvVQt1aNy/X6zl1zNWLs0U=","data/method/m11-travmy.json":"sha256-UKbIDxhxFMpWJ2GOWdV3A9Fasci/4gQ0fmT3fGPISYw=","data/method/m12-sudorogi.json":"sha256-gF12GngJuWKnGa9LYObLX2EYIyIJObuc7Z31xqAhIjU=","data/method/m13-psihologicheskaya-podderzhka.json":"sha256-PMcdzEU2hYiCVnhganCKzilepPEwfqRPJbOEjGVJoWw=","data/method/m14-polozhenie-tela.json":"sha256-YkyVtKi8e5E4MdUD3jBuEDl7Cb/Z67RUGaU4sotbjLE=","data/npa-220n.json":"sha256-lIuEUjFpazGH05Xf2FVtqBmZ3hjpALY8UDJwBaQELc8=","data/npa-2464.json":"sha256-yO+KAmrEB1b50kbVvT34O3GTBWdjLTjIDepnjN5phWQ=","data/npa-246n.json":"sha256-0/rm018CIF7eLIgoDptAhS6X+e6BcPNEVwPJjY8htlI=","data/npa-261n.json":"sha256-LPfGWJ0Llbo3v20euD64g9F61QnMH8MxYDajrLQuny4=","data/npa-262n.json":"sha256-z4xkE2hI65eoxF2QWAi+7fkZJ7VODQe6Zb6g2jMXGdE=","data/npa-323.json":"sha256-cc0L3Bpx1OTGeY1ThOCYxEnkh4bL2gcTlPXs1PMeH8Q=","data/npa-list.json":"sha256-RuymNRnrav8oc4NseS7+RDf0oKCcNYHPNxgWTD8kw2s=","data/npa-police.json":"sha256-gDfJwlVCVrliiQf6n+GWNosyzibrD4KGjo2eQvSEl64=","data/reference-release.json":"sha256-HCmA5WYwSsRME+SDq5D6guu06IaAVoQvVu/u8bI8xlU=","data/source-catalog.json":"sha256-wWKvb7XNx45vNa0WlEtOR417BPExUt/VsdeZJzmI12g=","data/special-conditions.json":"sha256-666eyY2gMYTS19CS3M/Xdk4aLPPwLalyQT0xBJE9WsE=","en/data/algorithm.json":"sha256-1Po6ZgwL3bw6WBijIpai988YYxr56ZhUOW+h5RKwKXY=","en/data/faq.json":"sha256-AL23gsX1FlSBj+RmCw8hz8NtC6eCCfaijt4z9r38Qh0=","en/data/glossary.json":"sha256-s082lg4eFswd7GwByKauFL0m+PbsRhRHL97AxBnDboc=","en/data/international-sources.json":"sha256-JwAjX1XBjdz/WDKhEll/8YJd6PETfYh7k+93rIoor9M=","en/data/medical-review.json":"sha256-rlXaBu0QujYGD/f9ZMyBYcxZLSycl51/XCLODka9A74=","en/data/method-index.json":"sha256-Dn9FIkYvYP8t1SmTZ5zix3WL62HGli5ogLdnC5YE/DQ=","en/data/method/m01-pravovye-osnovy.json":"sha256-1IGIiXGjuNWZB4IoAeYdtIVWA++i/UoFR8aUFEFbPho=","en/data/method/m02-osmotr-obstanovki.json":"sha256-QCfeZLNtQtTaEHL6J/Qf72TCgO3n+htZCkcSSBEfp84=","en/data/method/m03-krovotecheniya.json":"sha256-6T9ratF7WJD/KMdVS/U7d0qP7UPsSEqXhARy60ZQB/U=","en/data/method/m04-slr.json":"sha256-j5WbR893IbrSmSKhIGZBNPjFdRo4NfDyVlGHdmqfwEU=","en/data/method/m05-and.json":"sha256-0o8bxLYzTtGUBjB+DPPgw3qL80XWB07ycKZYDYvjP/Y=","en/data/method/m06-ustoychivoe-polozhenie.json":"sha256-IRgib14poXiCkRkv45tG2Fzk79NE3zpNfm3dchwhVjY=","en/data/method/m07-inorodnoe-telo.json":"sha256-Y3pt1UUnib502e8Jes6hf/rjGBBBZNYgdoUppVDygJ4=","en/data/method/m08-ozhogi.json":"sha256-vwFOFrPon0kDjMEFWbk85V5JJUJncQLq8X/tOgmD94w=","en/data/method/m09-pereohlazhdenie.json":"sha256-/Wr06IpD2q7jcDL8kG5Xdww9AMRb28s29hQemJrNcWU=","en/data/method/m10-otravleniya.json":"sha256-iki6GBWpT/YxgZgm3E1PoB5AQUl4LS/wHWl0QtZs9yY=","en/data/method/m11-travmy.json":"sha256-9+QrLq6JEvj9cwgH5+ELqtPaNLF2vhlT86WMhfwedXk=","en/data/method/m12-sudorogi.json":"sha256-jgqmZ2RmcoG8WJ2gYZinz+tRLHpHgvCLZV7YPFUiDzw=","en/data/method/m13-psihologicheskaya-podderzhka.json":"sha256-2kCuuQfLNH+BixpiTQyt90O6OCTGRot/hICcfNHAIsU=","en/data/method/m14-polozhenie-tela.json":"sha256-FPArdivjaD8yXBDudcSrBw010l2OT6V1LD7ZKL7/QdA=","en/data/npa-220n.json":"sha256-MwV0e5iiSzlA9Me/FKDswFcjNm3cw3Ti+eaX1PHxsFs=","en/data/npa-2464.json":"sha256-0oWIfk4DN6rY7aSvppY/A769xfWgQehJGL45rLqChI0=","en/data/npa-246n.json":"sha256-ALI9cpKSJTLo7Yhu7jvp7dzZzrKlRH2ecqFfspHYO+Y=","en/data/npa-261n.json":"sha256-gj3l+GO9Mdm39oRBlH5/+qY38pm0pfo7xiGTl8scanY=","en/data/npa-262n.json":"sha256-3+ZVo/yGPQRTan4vm5mB0DmGukIMQtefnGIdPDT8Nsw=","en/data/npa-323.json":"sha256-vdITOwlsZpOCNj4wF1/KAO5ia89yF5wodx/C81fBYes=","en/data/npa-list.json":"sha256-OBc0OxRGHFYw4g8FIBuOuRt7E9YkGNXARXWRZP0iLU8=","en/data/npa-police.json":"sha256-9DroB1txApz/XNfB4FwQ4mstXUTWhj1Fw9MDPaoTIcQ=","en/data/special-conditions.json":"sha256-3xp1N3QT3yn+J4MEjeZWOwxJufa0PMrKH+jQvdSHC0U=","en/scenarios/bank.json":"sha256-Br5QxBlrQPU0QOfMSGx3RTGQk+BVCPtQya20XnXFYTU=","en/scenarios/index.json":"sha256-3Q4ZSWI0EZGQDqZCT4WKYr/awgpm+7aP3bq+thA7dvo=","en/tests/index.json":"sha256-fZmOG0Y9DdUPMK4LzMOXRBvrgNhXumUhvu6pGA/TOkQ=","en/tests/test-01-obiazannosti.json":"sha256-4+SeanWgiiYTZXCNn3SuvvWhJy9tnwkUfJFHQQ1pqlI=","en/tests/test-02-algoritm.json":"sha256-ykGQQWfH2lr6HSKgxrVk6iDkYllvT8wFDHHUC9e0hjM=","en/tests/test-03-slr-and.json":"sha256-1YnyKFfbhjGFOYIbv5bI4LC9buyWwEj+w7MV6xam3WQ=","en/tests/test-04-krovotecheniya.json":"sha256-mdp1ZPIO/l9cTUbnvl9LkrS6v4X1xNUqNVCpEJtr5A0=","en/tests/test-05-situacii.json":"sha256-EFNqNb85cXxd7z6FcQl2xQmyckhS9Vz69h18X8znvhc=","en/tests/topic-01.json":"sha256-3vSx/T3t4QQqjHKFF9PP9KtlTZpUXn+oxkq9RZnUUUI=","en/tests/topic-02.json":"sha256-bFKOUUgi6rkYvaO5Juo/LN72Ue9HepzYjpx8UzAziig=","en/tests/topic-03.json":"sha256-79YHDPOq9n9DckefL6fFCZJb18w098epDVJ9tNbnhfU=","en/tests/topic-04.json":"sha256-rH0Fmne2c6wsAcPov6DNoJ/2Zi9ZsNB2yCtHwIQSxQE=","en/tests/topic-05.json":"sha256-z0gFR+X++oDqz/bRy0SWOp46peeOAKmW8ATG8mUZXsQ=","en/tests/topic-06.json":"sha256-W16XkwyrtV7ZmbS0Eab0sFiBvorsXzJ1k53P+ymxvnI=","en/tests/topic-07.json":"sha256-1j5yMcTcp4rWBQasUa1/wfJKFByMDWPiGqoKl7h/9D8=","en/tests/topic-08.json":"sha256-QynuJnn8Bhxa+K5xtaXGBP4VqF/fCFyC/2+iiEIyDUo=","en/tests/topic-09.json":"sha256-MCNKjAw/HoaZ4LdC5/bXWXZlrObfqlMniFLlwTrTDO0=","en/tests/topic-10.json":"sha256-wR/kcImovjBOkPjyNyf8d/H3GdimHoVKgkRDefqGbVI=","en/tests/topic-11.json":"sha256-WiCdEW5S0LQ06moMsv1HFD3m+vTB63HMnJn2nqzFSG0=","en/tests/topic-12.json":"sha256-Xiq/9P1CKXeWOhUKMMPpNfy8zVLL+fuQYwGRySq2+aA=","en/tests/topic-13.json":"sha256-M5YHLSpby/Iv7vlKeXOhW9tM95DMa9yJUCxLhw6kjjE=","en/tests/topic-14.json":"sha256-0BIkKIYeIjnng5GtzJETEens4yUsM7uqGuaPlX+K5/Y=","en/tests/topic-15.json":"sha256-LrYqgkA+slcCW03xXOQgiFpxkqsUoymay6lcP/kMMF4=","en/tests/topic-16.json":"sha256-SIqQq+LWD+J7HMkdc5O+JB9tR+ZMxqZLUwmZT8xQHTM=","js/i18n-zh.js":"sha256-5Yf79LjGSW8eqFa0CrsAqNlKLUQjSa1DbUKVqibYL0A=","js/i18n-zh.json":"sha256-zPiR2fh1VRwujpkRVywRQUx0bpPlIcWqeKsWwZMwm5E=","js/i18n.js":"sha256-zgDoziz34qoxFesWEomFVsbKt7nk2mfAVo2x1MIarfY=","scenarios/bank.json":"sha256-iCw3QKncco42vsDj1s2taRqaDzKI9y9NHme52wVixIc=","scenarios/index.json":"sha256-lfXavCeZP3kYpKdJL8DhZVf6KiBW5R+ni/A7IzH7Xro=","tests/index.json":"sha256-qADoPVSLSJ9LRzF/4Wy//ytYazGVFyiBW21TSyXwRS0=","tests/test-01-obiazannosti.json":"sha256-6J5xdQm57jC9PucGxe+VwC2uzclMCsos496LB6M77Bo=","tests/test-02-algoritm.json":"sha256-o96u932t9PvVqzgznHmp3cjDcH5InoF9WvNc8x8CTRQ=","tests/test-03-slr-and.json":"sha256-lo86Ad3DTxDlSP5mfhxvb/ae4tPYH8RTjAYzajft8Fs=","tests/test-04-krovotecheniya.json":"sha256-UnUutxMhyXIRjFQqKvHb4aSmWDpZQAajlRbcNZChluc=","tests/test-05-situacii.json":"sha256-Jcx/EEiUhcEZ9gEBSir4cnvLIqjubB9ats/AFZs+5MM=","tests/topic-01.json":"sha256-NTirWXOmwJM2guJmEHWqJ3ndEANOwNOHfMrxyiwN+bE=","tests/topic-02.json":"sha256-RwuAHaL79k9lBeFAy8Q9Y/93xk0Q0m5u14oaIyDhDeg=","tests/topic-03.json":"sha256-hvUKFcmYQ3DfopUEjHoFgf+SE62cya5hzJaX7/lapO4=","tests/topic-04.json":"sha256-n8b0oMIRpjyaE1LNYvRGgO6m+ZZxgzqEB9nObz4XWpo=","tests/topic-05.json":"sha256-+KIqPKxFJDZ0HZDLhzlRc/LjIjV51FjiyV44fWZyReU=","tests/topic-06.json":"sha256-t/pb4KqhhESxwBAGlqR2tpZbmoXX/qkXAgMOZ91cook=","tests/topic-07.json":"sha256-TG6bJl1rPmgIIyEaWqfIsHTXG1Met99edJ0A5y07k6E=","tests/topic-08.json":"sha256-OLLfw23zC2DLMWouwbeQ2660UTK47pzN8zjimQ5tNvU=","tests/topic-09.json":"sha256-V8U+FaoBrNHfqtCsPGngPjM7kol1yKDpAjea6ikyGhQ=","tests/topic-10.json":"sha256-tZb+gSBOBCAhCcF5HtbcEZKBrSGCojzGeKqbsm/Dq/8=","tests/topic-11.json":"sha256-+KoCHXwuCK72z7bOSkt0isU4pRDwV9w8sWs9wEMcHDg=","tests/topic-12.json":"sha256-BSH8ySfN1PMEoqM4r87VCyvW+z5Fs22yl+/pd+clR7A=","tests/topic-13.json":"sha256-DwE1uWOlJeZZfFj+bpSZS+QUVZgs75ksfIqBjghJj1I=","tests/topic-14.json":"sha256-9imU3X8F/QyHA0Lw4Ngddzfu9H9iTjVaM3+gIGm9u8g=","tests/topic-15.json":"sha256-OFjHkAeKjQZ/YL/J3tCcE8lUUt75Kr6YM8fGoSutj2s=","tests/topic-16.json":"sha256-5/HruuIA4rynhA5E20rO3HXlaKTpRFpk4TJEKvk8+qE=","zh/data/algorithm.json":"sha256-IjCRcISVPFuZ6b/MPo6KXIkxeCR3D0SAj3wcfwJQFu8=","zh/data/faq.json":"sha256-tpS86Hs0q/ApqjJ7z+txqpqU/dTvAs7FZSvgi9TCusk=","zh/data/glossary.json":"sha256-4ZtMchQFn0/KRc3mhY8skUw8ZdvOYnNG6B8az94DnGk=","zh/data/international-sources.json":"sha256-EAtoGVlbX7R/j1XH2K+5MufwJX/Pn4MJZV5RdKPle9I=","zh/data/medical-review.json":"sha256-rlXaBu0QujYGD/f9ZMyBYcxZLSycl51/XCLODka9A74=","zh/data/method-index.json":"sha256-Qfe1Z31RSOhWe6zeQ3VAO+yLwLbhNzF2yFbnZQl/rug=","zh/data/method/m01-pravovye-osnovy.json":"sha256-djGMsCSe4xzEiCTe7DxMNGhF9SUFO9u5vV+IQfTUG9E=","zh/data/method/m02-osmotr-obstanovki.json":"sha256-mZpZpoGJ7maHLQzQJoBiqRB9EQqPGQwvmZMiuWOGHKI=","zh/data/method/m03-krovotecheniya.json":"sha256-L7NEqpXhCYqHOWoTZRZVOuKYV9gaUe1Ts7miFPKRyuE=","zh/data/method/m04-slr.json":"sha256-/xST2fEJtHws7uCoBiPK2D58sEv7Y3YMOUw6X8Ebero=","zh/data/method/m05-and.json":"sha256-ac4LNJGhCz4rCNig7nNLELwmDPvvGE+0UTuTRYv76mU=","zh/data/method/m06-ustoychivoe-polozhenie.json":"sha256-3b9ifKmaSLX5YfWiExPK0c9bfakrgVM+o0la8C0UhSQ=","zh/data/method/m07-inorodnoe-telo.json":"sha256-Nx/CIm775sPLMI3fVwAm+lbo3cw81ZX2OnG26NppYbw=","zh/data/method/m08-ozhogi.json":"sha256-grxd/SmF4uEPMzWEhnGXaISHs24d+VdWMLrirO7fY4k=","zh/data/method/m09-pereohlazhdenie.json":"sha256-ogBhxrsDIgirENpebNGKvbhqHErsrlP64fvFHMXfCCA=","zh/data/method/m10-otravleniya.json":"sha256-4Al6f1IbzG23yGwD/1UjQBD7k2ZsPAPgMZ64tvxU2Dc=","zh/data/method/m11-travmy.json":"sha256-55EgBOLlKFzQ02w4/jbjJ0mGORynlG8d4zkw2SbMdWE=","zh/data/method/m12-sudorogi.json":"sha256-AAZilKZ9WHnIXZ1fTL4O8sUoUDKspFxrNUin+gdA2/k=","zh/data/method/m13-psihologicheskaya-podderzhka.json":"sha256-vALThrDBRPs3nzrUetw9xs1jxsOAZnRnt2RP1Y+ZSaQ=","zh/data/method/m14-polozhenie-tela.json":"sha256-As3NHnjO3vtgj5FLWDThpez3PmJpu6wDjdb8gG9DxfU=","zh/data/npa-220n.json":"sha256-qMy2wtuELfHHZu1jo9yqCtIel+oqOykX5unLIZd/Rn0=","zh/data/npa-2464.json":"sha256-FEuSLoQxt5mtJh95b9y8+Eu/EKTU0Ir6xYH2acGxK1Y=","zh/data/npa-246n.json":"sha256-JAbf+MXZHYwAZwQS0u7lhOsasCvpvhe6P7S6Fpy18uE=","zh/data/npa-261n.json":"sha256-u2myCKtqFFyXEodVjo/yAxLbwXc7cHPDnIwe1G+xCXc=","zh/data/npa-262n.json":"sha256-MLXlt+lPqa/RA55Tb93AnIRVZ+AHfVJk+M5E8RC5/Lg=","zh/data/npa-323.json":"sha256-4TFf12ncAbeG3Pfichz4jZ2LCs3oSPgFBz1FKZjTtqQ=","zh/data/npa-list.json":"sha256-tnBkragI2QZxXJbzA5eoEnY2Yy1Cje09CiEjyROBJJE=","zh/data/npa-police.json":"sha256-aBq4gfirkl3r7YYXqubmgj7P0b0/Fmk5bmBLHtcPcWQ=","zh/data/special-conditions.json":"sha256-HWTvi6m399XySiJsm79WNzHKw057DEv1GK2lxLfGSO4=","zh/scenarios/bank.json":"sha256-gPnD0uPXAA9N1qYSRY09LuMFfSkfDnBw7WcRemQHpgo=","zh/scenarios/index.json":"sha256-bgkclIPT+fxaAjBq75U1SmO18bWcIizEawqHLT86HNk=","zh/tests/index.json":"sha256-bvlUmBxkyPzhEy4UQhSk+ajwpduxcZFJsLnsO9APNNw=","zh/tests/test-01-obiazannosti.json":"sha256-OM2Jv2LTtWEnu/TUwjCJk9WRERIMmOIc3oOaLuNzru8=","zh/tests/test-02-algoritm.json":"sha256-phqTd2472xWJISAcQZdJ+gdaPp4lfCa7HbCJCTj/2Lw=","zh/tests/test-03-slr-and.json":"sha256-bEdkgUNVBgMJh5jR+1wJUa3TFvZHOjnm3Yp/RfP3ai0=","zh/tests/test-04-krovotecheniya.json":"sha256-YzHFFMaFTZSApu9RlnDKbNx6bMcezwHt1NQAD/1AnkY=","zh/tests/test-05-situacii.json":"sha256-A1jFbp8rWEIjcW8/h5stNIeFgoFcun0Tqg4epRSScTk=","zh/tests/topic-01.json":"sha256-JX3Xjfyfy0okZSZlETQr9VV0RUHAJHbvOMfdyIbkU2I=","zh/tests/topic-02.json":"sha256-iSvMj6uPpLZgd24RxGXmXr9tBU7XWCmXwUUzgrEwYEw=","zh/tests/topic-03.json":"sha256-5BcKX/+zC9n3Sz5fh2rfC9RY9qb70TBgEYAgACYOs0o=","zh/tests/topic-04.json":"sha256-rcx/CHvlHrTwE/hEMpkQBPOrJv+nLLBnvrKaRnWB9N8=","zh/tests/topic-05.json":"sha256-vn7g9R0Qph1+lXj4afm1WrdlIHtwFG6/IjdAv4cLsPQ=","zh/tests/topic-06.json":"sha256-XuSMfUtunpOA3FxhJjIz0lf5YhxrbYs/sKdYjm15fb4=","zh/tests/topic-07.json":"sha256-dNFMQK3DmfpS8om30Rs+d4Rtlom/TH2iYwfx+kVvDvM=","zh/tests/topic-08.json":"sha256-JtkzigoqovX2Z068V9JCcvO6oqFvI7FKyMANmxm2phI=","zh/tests/topic-09.json":"sha256-MoG6mixB3E0WNO/cHvQQpuDyUTHG5rxBnmzVQXi6XlU=","zh/tests/topic-10.json":"sha256-sGcFn2aBP0jHl9lNwJn14N9T3c70MkepN2gDSkdS72s=","zh/tests/topic-11.json":"sha256-lwc5BcL9gFBsVvQg/PqneV17mtFuwag4o8dU9iy4fMs=","zh/tests/topic-12.json":"sha256-B26MNiHji+FkBW+qvATON75BnTB3C9uEB+V97hUEQzw=","zh/tests/topic-13.json":"sha256-Jp1BduzP1YCCSRw74br6i8tMQZc2EtpaIDpczs7w68o=","zh/tests/topic-14.json":"sha256-lgHPbnpTHWSPSCQ58PVlmZ///r55PmhTjzHZ11wPbmo=","zh/tests/topic-15.json":"sha256-SAHyCgjAXeKhvVmiUt0oMJvWpHL/ZGi0ojFWcEc7Q5I=","zh/tests/topic-16.json":"sha256-SXOG5zi4YbuwhtEETPP/M8BZnP+J8kAy3b+nIbFUd1k="};
  const official = "https://clashroalartemon-max.github.io/first-aid-multitool/";
  const root = new URL("./", location.href);
  const local = location.hostname==="localhost" || location.hostname==="127.0.0.1" || location.hostname==="[::1]";
  const app = root.href==="https://clashroalartemon-max.github.io/assets/www/";
  const trustedAddress = root.href===official && !location.username && !location.password;
  const framed = window.self!==window.top;
  const page = location.pathname.split("/").pop() || "index.html";
  const bytes = s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
  const encode = bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes)));
  const digest = data=>crypto.subtle.digest("SHA-256",data);
  const hex = data=>Array.from(new Uint8Array(data),x=>x.toString(16).padStart(2,"0")).join("");
  const fail = ()=>{throw Error("Release integrity check failed");};
  const cleanPath = source=>{
    const url=new URL(source,root);
    if(url.origin!==root.origin || !url.pathname.startsWith(root.pathname) || url.username || url.password) fail();
    return url.pathname.slice(root.pathname.length);
  };
  function hash(path){
    const value=hashes[cleanPath(path)];
    if(typeof value!=="string" || !value.startsWith("sha256-")) fail();
    return value;
  }
  async function data(path){
    const url=new URL(path,root);
    const integrity=hash(url);
    const response=await fetch(url.href,{mode:"same-origin",credentials:"omit",cache:"no-cache",redirect:"error",integrity});
    if(!response.ok || response.redirected) fail();
    // Check bytes even in WebViews without Request.integrity enforcement.
    if(!crypto.subtle || "sha256-"+encode(await digest(await response.clone().arrayBuffer()))!==integrity) fail();
    return response;
  }
  let assetError=false;
  const sensitive = (trustedAddress || local || app) && !framed && window.isSecureContext;
  Object.defineProperty(window,"PP_TRUST",{value:Object.freeze({hash,data,get sensitive(){return sensitive && !assetError;},
    async authorize(){
      if(!this.sensitive || !crypto.subtle) fail();
      if(!app) await readRelease();
      if(!this.sensitive) fail();
    }})});

  // The host does not expose a frame-ancestors header setting. Keep interactive
  // pages inert inside frames. This is supplementary to browser policy.
  if(framed) {
    document.documentElement.inert=true;
    document.documentElement.style.visibility="hidden";
  }
  window.addEventListener("error",event=>{
    if(!event.target?.integrity) return;
    rejectAssets();
  },true);
  function rejectAssets(){
    assetError=true;
    window.dispatchEvent(new Event("pp:trust-error"));
    if(document.body) warn();
  }
  const t=(ru,en,zh)=>({ru,en,zh})[window.PP?.getLang?.()]||ru;
  function warn(){
    if(framed || document.getElementById("trust-alert")) return;
    const alert=document.createElement("aside");
    alert.id="trust-alert";
    alert.setAttribute("role","alert");
    alert.textContent=assetError ?
      t("Файл не загрузился или не прошёл проверку. Обновите страницу. Не вводите ключи.",
        "A file failed to load or verify. Reload the page. Do not enter keys.",
        "文件加载或验证失败。请刷新页面，不要输入密钥。"):
      t("Адрес отличается от официального. Не вводите пароли и ключи.",
        "This is not the official address. Do not enter passwords or keys.",
        "当前地址与官方网址不符。请勿输入密码或密钥。");
    const a=document.createElement("a");
    a.href=official;a.textContent=official;
    alert.append(" ",a);
    document.body.prepend(alert);
  }
  async function readRelease() {
    const r=await fetch(new URL("release.json",root),{cache:"no-store",credentials:"omit",mode:"same-origin",redirect:"error"});
    if(!r.ok || r.redirected) fail();
    const record=await r.json();
    if(record.key!==publicKey || record.payload?.site!==official || record.payload?.format!=="first-aid-release-1") fail();
    const key=await crypto.subtle.importKey("spki",bytes(publicKey),{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
    const message=new TextEncoder().encode(JSON.stringify(record.payload));
    if(!await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},key,bytes(record.signature),message)) fail();
    return record.payload;
  }
  function mount(){
    if(framed) return;
    if(assetError || (!trustedAddress && !local && !app)) warn();
    const controls=document.getElementById("trust-controls");
    if(!controls) return;
    controls.replaceChildren();
    function add(tag,text){
      const el=document.createElement(tag);el.textContent=text;controls.append(el);return el;
    }
    const label=trustedAddress?t("Официальный адрес · HTTPS","Official address · HTTPS","官方网址 · HTTPS"):
      app?t("Локальная версия Android","Local Android version","Android 本地版本"):
      local?t("Локальная проверка","Local preview","本地预览"):
      t("Адрес не совпадает","Address mismatch","地址不符");
    const caption=add("strong",label);
    if(!trustedAddress && !local && !app) caption.className="trust-error";
    if(app){
      add("p",t("Этот экран входит в APK. Для проверки веб-версии откройте официальный сайт в браузере.",
        "This page is packaged in the APK. To verify the website, open it in a browser.",
        "此页面位于 APK 中。如需验证网站，请在浏览器中打开官网。"));
      return;
    }
    if(!crypto.subtle || !window.isSecureContext) {
      add("p",t("Проверка подписи недоступна.","Signature verification unavailable.","无法验证签名。"));return;
    }
    add("p",t("Отпечаток ключа выпуска · SHA-256","Release key fingerprint · SHA-256","发布密钥指纹 · SHA-256"));
    const pin=add("code","…");
    digest(bytes(publicKey)).then(d=>{pin.textContent=hex(d);});
    add("p",t("Сверьте отпечаток с тем, который вы получили отдельно. Сертификат HTTPS можно посмотреть в сведениях о подключении в браузере.",
      "Compare this fingerprint with the one you received separately. View the HTTPS certificate in your browser’s connection details.",
      "请与通过其他渠道取得的指纹核对。可在浏览器连接信息中查看 HTTPS 证书。"));
    const source=add("a",t("Подписанный список файлов","Signed file list","已签名的文件清单"));
    source.href="release.json";source.download="first-aid-release.json";
    const repo=add("a",t("Проверка вне сайта","Independent verification","独立验证"));
    repo.href="https://github.com/clashroalartemon-max/first-aid-multitool/blob/main/SECURITY.md";
    repo.target="_blank";repo.rel="noopener noreferrer";
    if(!trustedAddress && !local) return;
    const run=add("button",t("Проверить страницу","Verify this page","验证当前页面"));
    const full=add("button",t("Проверить офлайн-комплект","Verify offline package","验证离线资源包"));
    run.type=full.type="button";
    const status=add("p",t("Подпись пока не проверена.","Signature not checked yet.","尚未验证签名。"));
    status.setAttribute("role","status");
    async function check(all){
      run.disabled=full.disabled=true;
      status.className="";
      status.textContent=t("Проверяю подпись…","Verifying signature…","正在验证签名…");
      try {
        const payload=await readRelease();
        const files=payload.files;
        const requested=all?Object.keys(files):[...new Set([page,"sw.js",
          ...Array.from(document.querySelectorAll("script[src],link[rel=stylesheet]"),el=>cleanPath(el.src||el.href))])];
        let count=0;
        for(let i=0;i<requested.length;i+=6) {
          await Promise.all(requested.slice(i,i+6).map(async path=>{
            const expected=files[path];
            if(!expected || !/^[a-z0-9._/-]+$/.test(path) || cleanPath(path)!==path) fail();
            const r=await fetch(new URL(path,root),{mode:"same-origin",cache:"no-store",credentials:"omit",redirect:"error"});
            if(!r.ok || r.redirected || encode(await digest(await r.arrayBuffer()))!==expected) fail();
            count++;
          }));
          status.textContent=count+" / "+requested.length;
        }
        if(assetError) fail();
        const extra=all?t(" Дополнительные иллюстрации проверяются при загрузке через офлайн-модуль.",
          " Additional images are checked when loaded by the service worker.",
          " 其余插图由离线服务在加载时验证。"):"";
        status.textContent=t("Подпись верна. Совпало файлов","Signature valid. Matching files","签名有效。文件匹配数")+
          " "+count+" / "+requested.length+" · "+payload.version+" · "+
          t("Проверена доступная копия, в том числе из офлайн-кэша.","Checks the available copy, which may be cached.","验证的是当前可用副本，可能来自离线缓存。")+extra;
      } catch {
        rejectAssets();
        status.className="trust-error";
        status.textContent=t("Подлинность не подтверждена. Проверьте подключение и адрес. До успешной проверки не вводите ключи.",
          "Verification failed. Check your connection and the address. Do not enter keys until verification succeeds.",
          "验证失败。请检查连接和网址，验证成功前请勿输入密钥。");
      } finally {run.disabled=full.disabled=false;}
    }
    run.onclick=()=>check(false);
    full.onclick=()=>check(true);
  }
  document.addEventListener("DOMContentLoaded",mount,{once:true});
  // A prior PWA cache can serve obsolete files on the first update.
  if(navigator.serviceWorker) navigator.serviceWorker.addEventListener("controllerchange",()=>{
    if(assetError && !document.querySelector("#pane-player:not([hidden]),input:focus,textarea:focus")) {
      try {
        if(sessionStorage.getItem("pp-reload-key")!==publicKey){
          sessionStorage.setItem("pp-reload-key",publicKey);
          location.reload();
        }
      } catch {}
    }
  });
})();
