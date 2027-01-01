/* Release pin and data allowlist refreshed by tools/release.cjs. */
(function () {
  // Apply the appearance preference before the first paint, even if the
  // settings panel is not opened. Browsers own navigation and history.
  var root = document.documentElement;
  try {
    if (localStorage.getItem("pp-motion") === "0") root.setAttribute("data-motion", "off");
  } catch (e) {}
  function skipMotion() {
    return root.getAttribute("data-motion") === "off" ||
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  function checkTransition(event) {
    // The destination may opt out after pageswap, rejecting ready.
    if (event.viewTransition) Promise.all([event.viewTransition.ready, event.viewTransition.finished, event.viewTransition.updateCallbackDone]).catch(function () {
      if (event.type === "pagereveal") root.classList.remove("pp-native-transitions");
    });
    if (event.viewTransition && skipMotion()) event.viewTransition.skipTransition();
    // A browser can support pagereveal yet have no transition for this
    // navigation (direct visit, reload, or non-participating previous page).
    if (event.type === "pagereveal") root.classList.toggle("pp-native-transitions", !!event.viewTransition);
  }
  if ("onpagereveal" in window) {
    root.classList.add("pp-native-transitions");
    window.addEventListener("pagereveal", checkTransition);
    window.addEventListener("pageswap", checkTransition);
  }
  try {
    if (location.origin === "https://appassets.androidplatform.net") root.classList.add("native-android");
    if (location.hash || !/\/(?:index\.html)?$/i.test(location.pathname)) return;
    // The Android launcher marks only a fresh WebView. Consume the marker
    // before navigation, reload or state restoration can replay the scene.
    if (location.origin === "https://appassets.androidplatform.net") {
      if (location.search !== "?launch=android") return;
      history.replaceState(history.state, "", location.pathname);
    } else {
      if (location.search) return;
      var entry = window.navigation && window.navigation.currentEntry;
      if (entry ? entry.index > 0 : window.history.length > 1) return;
      var nav = performance.getEntriesByType("navigation")[0];
      if (nav && (nav.type === "reload" || nav.type === "back_forward")) return;
    }
    if (skipMotion() || localStorage.getItem("pp-splash") === "0") return;
    var intro = localStorage.getItem("pp-intro");
    root.setAttribute("data-intro-paint", intro === "pulse" || intro === "book" ? intro : "badge");
    root.classList.add("pp-splash-pending");
    setTimeout(function () {
      if (!document.querySelector(".pp-splash")) {
        root.classList.remove("pp-splash-pending");
        root.removeAttribute("data-intro-paint");
      }
    }, 2300);
  } catch (e) {}
})();
(function(){
  "use strict";
  const publicKey = "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAECyjYciWAn0LyE3RokN+RSqbUq8ca8dkDEXaJLFByZGUQW0PiWeUYfK4qvsDrndBopBGoleDAeR06vThANw85Lw==";
  const hashes = {"data/algorithm.json":"sha256-GM4aqbl1wTQfFUocqn8xshD2l+NWpDztuNoqGjz3gtc=","data/bank-review/en.json":"sha256-g8wm3L+zOJFs1gXoJD8HcjAs9vcXLGSxhxMey3/C/Dc=","data/bank-review/ru.json":"sha256-rNyOrkWzAgFg8gidKxUGYd+muoM4a6Pp/yu9Acwiv4Y=","data/bank-review/zh.json":"sha256-dSxU04ipmuatq7q/FEQkI5ujetnGs/qqglY48uRpFvo=","data/faq.json":"sha256-TNAWooNbvIJ7jeXoWVrEFIQPxGXEshSmrLLkmGueLfE=","data/glossary.json":"sha256-F5zMxFJZbub0RQ7TvZPjRm3UT3UHArnWmE7/2jnepEA=","data/international-sources.json":"sha256-Ag0wTucY+AP8Iegfqfa+fe7EgwV5hIeLaT/6xqJDzhc=","data/medical-review.json":"sha256-ewTQzmyNbU4hGis6tiv5QJKALT6JgqgVs554SJExY8s=","data/method-index.json":"sha256-HiL+854cXnWv4IQsH+nQFr134+jcS/XyduEOLKgLJqk=","data/method/m01-pravovye-osnovy.json":"sha256-se5pFEuoFOaXAlQs4F4P/k3ncgP+21Lc6V9S4tX7R18=","data/method/m02-osmotr-obstanovki.json":"sha256-Qe49Tn3FAT88EtUDvnLFbCJepiGKBgd2Q1K45dN1To4=","data/method/m03-krovotecheniya.json":"sha256-4IWwGaHpIoWnieJEBDeYMGYKnkj+CsUcIbsRSqYmQYk=","data/method/m04-slr.json":"sha256-9Ek/xnd2+QPP9XJ/QtCv7WPU00JIeCgTmihpiJPZTHg=","data/method/m05-and.json":"sha256-KUSAIPpPscs6erwgMYBi40pPekfB1GQpSVsGEZ0mcXg=","data/method/m06-ustoychivoe-polozhenie.json":"sha256-7pDISH5vPgz7rAcQQAStE1YEy1xf8iEJjS6lApOzLrI=","data/method/m07-inorodnoe-telo.json":"sha256-ma4ES7/xwYVxcPbYP7TyDBUCCOMls54zYXceP9UvVOs=","data/method/m08-ozhogi.json":"sha256-vNK/hXtb8oqoSYzYTE5XctXa7o69z5V9QMMsx02S/sA=","data/method/m09-pereohlazhdenie.json":"sha256-lIU7dK+BYO9PWhJllvYc0X8sonemk4BtenA2IoUlKzk=","data/method/m10-otravleniya.json":"sha256-S3ssZ0CDLMq8lVERo4wdcbDTOEWIDYJ2PnVPovBhy5g=","data/method/m11-travmy.json":"sha256-3gWhps23cQm2iZjuPDdTMewGHMlHMdNfxrdBNaj+1N0=","data/method/m12-sudorogi.json":"sha256-gF12GngJuWKnGa9LYObLX2EYIyIJObuc7Z31xqAhIjU=","data/method/m13-psihologicheskaya-podderzhka.json":"sha256-PMcdzEU2hYiCVnhganCKzilepPEwfqRPJbOEjGVJoWw=","data/method/m14-polozhenie-tela.json":"sha256-NuOPdBuzzxBEA4u+s6lm/pDESc2yAgkWWcoJQKbUCRw=","data/npa-220n.json":"sha256-dM2TfZQNQfXG+3s1NaVg493m1JN1V5TOALYCAK+NT0U=","data/npa-323.json":"sha256-CuHVoVfsGIWOM67kfNjlZHsVzaxgC5qA+VGI84dFBMw=","data/npa-list.json":"sha256-KmtCN2C73VfcHf8o/MGXpS6pAbfXu/43rM05jIxTJaU=","data/npa-police.json":"sha256-1vG9PLQOU2jwsrB9AIhiEAneVuzaXQ9TB4jzJ0EzH9Y=","data/reference-release.json":"sha256-rMVLuHGiFzi34KN/3aLiZf077QeTwCs380zg37CEBf8=","data/special-conditions.json":"sha256-666eyY2gMYTS19CS3M/Xdk4aLPPwLalyQT0xBJE9WsE=","en/data/algorithm.json":"sha256-k4Zv/v9o7S18ccKt99uNHhQNpgWFaGY0RwK9ywmXIU0=","en/data/faq.json":"sha256-PWLwKtuLSnTUpMV1oDtbOKbRdID11smMo2oZ9+kVSdY=","en/data/glossary.json":"sha256-sqTz9v47GiP8+AFGFcl0L0mCkr7irLKCNtJs+Tq3jb4=","en/data/international-sources.json":"sha256-B6JmWeHfbOzXE/lJBMhuXqqVRKa3sNKuFtBe5UwByGs=","en/data/medical-review.json":"sha256-DX+6+mUE5dtPYEem2da1BGzQ74ZQbBhbo/PlD+Jabec=","en/data/method-index.json":"sha256-Dn9FIkYvYP8t1SmTZ5zix3WL62HGli5ogLdnC5YE/DQ=","en/data/method/m01-pravovye-osnovy.json":"sha256-1IGIiXGjuNWZB4IoAeYdtIVWA++i/UoFR8aUFEFbPho=","en/data/method/m02-osmotr-obstanovki.json":"sha256-QCfeZLNtQtTaEHL6J/Qf72TCgO3n+htZCkcSSBEfp84=","en/data/method/m03-krovotecheniya.json":"sha256-6T9ratF7WJD/KMdVS/U7d0qP7UPsSEqXhARy60ZQB/U=","en/data/method/m04-slr.json":"sha256-uaxR/EQbHLETtON4MZSEABy7uU9ljUU2GIGV2cWCFuE=","en/data/method/m05-and.json":"sha256-0o8bxLYzTtGUBjB+DPPgw3qL80XWB07ycKZYDYvjP/Y=","en/data/method/m06-ustoychivoe-polozhenie.json":"sha256-IRgib14poXiCkRkv45tG2Fzk79NE3zpNfm3dchwhVjY=","en/data/method/m07-inorodnoe-telo.json":"sha256-pk/OgTFLzGaqSwSiV1HJzBBNbv3nPV2pLCZO99ol2vw=","en/data/method/m08-ozhogi.json":"sha256-p5UtcjjxJZpDAOVV3Kk+hsFAN30kRW1qQ8o4HuJbZfg=","en/data/method/m09-pereohlazhdenie.json":"sha256-JudOrDg+EykpLMTHWQ8ChO26zmfCFyIGkldeKmhK3Uc=","en/data/method/m10-otravleniya.json":"sha256-VRmBXkqIIeXu3ITJySWrUhq4/SlsSAQg8hxP3ZJUOAM=","en/data/method/m11-travmy.json":"sha256-Rhn+iR8czRk+OsZh8ZZdT6A/IXHWlCf+wuwtN5ctmgc=","en/data/method/m12-sudorogi.json":"sha256-jgqmZ2RmcoG8WJ2gYZinz+tRLHpHgvCLZV7YPFUiDzw=","en/data/method/m13-psihologicheskaya-podderzhka.json":"sha256-2kCuuQfLNH+BixpiTQyt90O6OCTGRot/hICcfNHAIsU=","en/data/method/m14-polozhenie-tela.json":"sha256-gUGTW8uX3htE2qTXNMT5yTOATqjeNWC3thmeJH0/Sio=","en/data/npa-220n.json":"sha256-ECqBpHtDKK6hlsS9OBGAegSWKbZ3oF2IaEsVQ61Bsv4=","en/data/npa-323.json":"sha256-v/BgCoAUy3d4fltBiSK2+xNdsnz7elBrfoJoaxFyYiA=","en/data/npa-list.json":"sha256-WWNXl7a+WMr23Yy3NIQsBIC+jh3Pns0S/USzzy7gvIQ=","en/data/npa-police.json":"sha256-sbj5oQoxuQAlOyLRQjI6FCxRicM+K5sIef1V0Ur1WY0=","en/data/special-conditions.json":"sha256-3xp1N3QT3yn+J4MEjeZWOwxJufa0PMrKH+jQvdSHC0U=","en/scenarios/bank.json":"sha256-+CHWuORKW+Zh+3C410+uL19WvvFbMVTDinx+abV1AC4=","en/scenarios/index.json":"sha256-drPyETvekq8bGm7tC/iKff939bSGoyIJVpb6ik5uiro=","en/tests/index.json":"sha256-fZmOG0Y9DdUPMK4LzMOXRBvrgNhXumUhvu6pGA/TOkQ=","en/tests/test-01-obiazannosti.json":"sha256-4+SeanWgiiYTZXCNn3SuvvWhJy9tnwkUfJFHQQ1pqlI=","en/tests/test-02-algoritm.json":"sha256-ykGQQWfH2lr6HSKgxrVk6iDkYllvT8wFDHHUC9e0hjM=","en/tests/test-03-slr-and.json":"sha256-1YnyKFfbhjGFOYIbv5bI4LC9buyWwEj+w7MV6xam3WQ=","en/tests/test-04-krovotecheniya.json":"sha256-BHbQJrhljg7KYgVTB3dNk5/2De+vm93fIkds9IIatO8=","en/tests/test-05-situacii.json":"sha256-EFNqNb85cXxd7z6FcQl2xQmyckhS9Vz69h18X8znvhc=","en/tests/topic-01.json":"sha256-3vSx/T3t4QQqjHKFF9PP9KtlTZpUXn+oxkq9RZnUUUI=","en/tests/topic-02.json":"sha256-bFKOUUgi6rkYvaO5Juo/LN72Ue9HepzYjpx8UzAziig=","en/tests/topic-03.json":"sha256-79YHDPOq9n9DckefL6fFCZJb18w098epDVJ9tNbnhfU=","en/tests/topic-04.json":"sha256-rH0Fmne2c6wsAcPov6DNoJ/2Zi9ZsNB2yCtHwIQSxQE=","en/tests/topic-05.json":"sha256-z0gFR+X++oDqz/bRy0SWOp46peeOAKmW8ATG8mUZXsQ=","en/tests/topic-06.json":"sha256-W16XkwyrtV7ZmbS0Eab0sFiBvorsXzJ1k53P+ymxvnI=","en/tests/topic-07.json":"sha256-1j5yMcTcp4rWBQasUa1/wfJKFByMDWPiGqoKl7h/9D8=","en/tests/topic-08.json":"sha256-QynuJnn8Bhxa+K5xtaXGBP4VqF/fCFyC/2+iiEIyDUo=","en/tests/topic-09.json":"sha256-MCNKjAw/HoaZ4LdC5/bXWXZlrObfqlMniFLlwTrTDO0=","en/tests/topic-10.json":"sha256-wR/kcImovjBOkPjyNyf8d/H3GdimHoVKgkRDefqGbVI=","en/tests/topic-11.json":"sha256-WiCdEW5S0LQ06moMsv1HFD3m+vTB63HMnJn2nqzFSG0=","en/tests/topic-12.json":"sha256-Xiq/9P1CKXeWOhUKMMPpNfy8zVLL+fuQYwGRySq2+aA=","en/tests/topic-13.json":"sha256-M5YHLSpby/Iv7vlKeXOhW9tM95DMa9yJUCxLhw6kjjE=","en/tests/topic-14.json":"sha256-0BIkKIYeIjnng5GtzJETEens4yUsM7uqGuaPlX+K5/Y=","en/tests/topic-15.json":"sha256-LrYqgkA+slcCW03xXOQgiFpxkqsUoymay6lcP/kMMF4=","en/tests/topic-16.json":"sha256-SIqQq+LWD+J7HMkdc5O+JB9tR+ZMxqZLUwmZT8xQHTM=","js/i18n-zh.js":"sha256-SKN7qUtuKdwKOJKE5ZhcM0++fbSbXO0t1wIsKv3QStg=","js/i18n-zh.json":"sha256-cgIVYoJvWNE+qk5ZC7+NtPupJiigAF5QSireOKOgH9w=","js/i18n.js":"sha256-kvzo/Hm85cVCQblAEqu8dMr0LSGf2/vVJM1qWbgkdJs=","lab/bank/data/reference-v1.json":"sha256-+Jz81GorRg6AKFoej6DYCcV94170A9JPUtAZEa4Hw/A=","scenarios/bank.json":"sha256-Z9V1tRzRBGNRE+aPiEv3/TWKQHnUCjsPDMLKx42IaD8=","scenarios/index.json":"sha256-lfXavCeZP3kYpKdJL8DhZVf6KiBW5R+ni/A7IzH7Xro=","scenarios/lesson-topics.json":"sha256-9dCTtbEF3OZb1AMaK3szrxapy4UTb54jKfqdU/f72Wg=","tests/index.json":"sha256-qADoPVSLSJ9LRzF/4Wy//ytYazGVFyiBW21TSyXwRS0=","tests/test-01-obiazannosti.json":"sha256-6J5xdQm57jC9PucGxe+VwC2uzclMCsos496LB6M77Bo=","tests/test-02-algoritm.json":"sha256-o96u932t9PvVqzgznHmp3cjDcH5InoF9WvNc8x8CTRQ=","tests/test-03-slr-and.json":"sha256-lo86Ad3DTxDlSP5mfhxvb/ae4tPYH8RTjAYzajft8Fs=","tests/test-04-krovotecheniya.json":"sha256-dANcxO9LGA2YgZ+EBaDnXQ/VwVh4kALGaIqra5T5mco=","tests/test-05-situacii.json":"sha256-Jcx/EEiUhcEZ9gEBSir4cnvLIqjubB9ats/AFZs+5MM=","tests/topic-01.json":"sha256-NTirWXOmwJM2guJmEHWqJ3ndEANOwNOHfMrxyiwN+bE=","tests/topic-02.json":"sha256-RwuAHaL79k9lBeFAy8Q9Y/93xk0Q0m5u14oaIyDhDeg=","tests/topic-03.json":"sha256-hvUKFcmYQ3DfopUEjHoFgf+SE62cya5hzJaX7/lapO4=","tests/topic-04.json":"sha256-n8b0oMIRpjyaE1LNYvRGgO6m+ZZxgzqEB9nObz4XWpo=","tests/topic-05.json":"sha256-+KIqPKxFJDZ0HZDLhzlRc/LjIjV51FjiyV44fWZyReU=","tests/topic-06.json":"sha256-t/pb4KqhhESxwBAGlqR2tpZbmoXX/qkXAgMOZ91cook=","tests/topic-07.json":"sha256-TG6bJl1rPmgIIyEaWqfIsHTXG1Met99edJ0A5y07k6E=","tests/topic-08.json":"sha256-OLLfw23zC2DLMWouwbeQ2660UTK47pzN8zjimQ5tNvU=","tests/topic-09.json":"sha256-V8U+FaoBrNHfqtCsPGngPjM7kol1yKDpAjea6ikyGhQ=","tests/topic-10.json":"sha256-tZb+gSBOBCAhCcF5HtbcEZKBrSGCojzGeKqbsm/Dq/8=","tests/topic-11.json":"sha256-+KoCHXwuCK72z7bOSkt0isU4pRDwV9w8sWs9wEMcHDg=","tests/topic-12.json":"sha256-BSH8ySfN1PMEoqM4r87VCyvW+z5Fs22yl+/pd+clR7A=","tests/topic-13.json":"sha256-DwE1uWOlJeZZfFj+bpSZS+QUVZgs75ksfIqBjghJj1I=","tests/topic-14.json":"sha256-9imU3X8F/QyHA0Lw4Ngddzfu9H9iTjVaM3+gIGm9u8g=","tests/topic-15.json":"sha256-OFjHkAeKjQZ/YL/J3tCcE8lUUt75Kr6YM8fGoSutj2s=","tests/topic-16.json":"sha256-5/HruuIA4rynhA5E20rO3HXlaKTpRFpk4TJEKvk8+qE=","zh/data/algorithm.json":"sha256-5oc1N8TTZqwzIqZezwFFK+vjecuJbjb3iPZlEODlVJU=","zh/data/faq.json":"sha256-C7omQltvy60s3/56S9ljRmCHjwmcRyqsWy407UPyz/c=","zh/data/glossary.json":"sha256-GY6mailiDZsbcjuc+R5x7PNYLfFqYsIgGjAnFa1u0tg=","zh/data/international-sources.json":"sha256-Hz8gyCM3mLsTG7JR/C2giIf/bF5QlDosjhn1DbIZaHA=","zh/data/medical-review.json":"sha256-grdMgIUnMas7k364hNhB4gAHTkYicUufh3Co/PVsixg=","zh/data/method-index.json":"sha256-Qfe1Z31RSOhWe6zeQ3VAO+yLwLbhNzF2yFbnZQl/rug=","zh/data/method/m01-pravovye-osnovy.json":"sha256-djGMsCSe4xzEiCTe7DxMNGhF9SUFO9u5vV+IQfTUG9E=","zh/data/method/m02-osmotr-obstanovki.json":"sha256-mZpZpoGJ7maHLQzQJoBiqRB9EQqPGQwvmZMiuWOGHKI=","zh/data/method/m03-krovotecheniya.json":"sha256-L7NEqpXhCYqHOWoTZRZVOuKYV9gaUe1Ts7miFPKRyuE=","zh/data/method/m04-slr.json":"sha256-4S8x7b66FNp/+RwczmpsWS5P00AbOWw6xeHPmnYCX+E=","zh/data/method/m05-and.json":"sha256-ac4LNJGhCz4rCNig7nNLELwmDPvvGE+0UTuTRYv76mU=","zh/data/method/m06-ustoychivoe-polozhenie.json":"sha256-3b9ifKmaSLX5YfWiExPK0c9bfakrgVM+o0la8C0UhSQ=","zh/data/method/m07-inorodnoe-telo.json":"sha256-PSs7PfpQNY1NEnIONwoUpVB7T5MkdrWxCWgEcti0wPY=","zh/data/method/m08-ozhogi.json":"sha256-MVAcomHe4n+VjodzRAzxbOGufguTSmTWmTVo4Kwn8fY=","zh/data/method/m09-pereohlazhdenie.json":"sha256-ClFUOf2HKYygqBYw1U/Xbi6C2ceE8nT8EOeLwtZk8+8=","zh/data/method/m10-otravleniya.json":"sha256-sEcpbGZqSf4l98qmJtQlkuicLGGa8BaNQD50Nuj8e64=","zh/data/method/m11-travmy.json":"sha256-sfIKvejVlB1pBqrnV14xiQ6AXhw+pbBDjS67y0GieGA=","zh/data/method/m12-sudorogi.json":"sha256-AAZilKZ9WHnIXZ1fTL4O8sUoUDKspFxrNUin+gdA2/k=","zh/data/method/m13-psihologicheskaya-podderzhka.json":"sha256-vALThrDBRPs3nzrUetw9xs1jxsOAZnRnt2RP1Y+ZSaQ=","zh/data/method/m14-polozhenie-tela.json":"sha256-x7z1IzyTFDTi5a9c6BQWP22+ntd7VJbOIt7JUNTzli4=","zh/data/npa-220n.json":"sha256-1NgyC4v+Pkc2l3gALF3JrY0y9bWMgQJFNfag1oWVqqA=","zh/data/npa-323.json":"sha256-2q384TqBDMntPNXrkye/ts8UHLdNIpYaXP7Fn7yBwmo=","zh/data/npa-list.json":"sha256-qLVQtJl64OQuxAh2YWHzW/8yObGBAcbcdQraY84MKxg=","zh/data/npa-police.json":"sha256-Ga4X0yilA7inFsq3VuY3ibFmPIcdL2F+tSYbaZ8bjGM=","zh/data/special-conditions.json":"sha256-HWTvi6m399XySiJsm79WNzHKw057DEv1GK2lxLfGSO4=","zh/scenarios/bank.json":"sha256-6WEE0ivLlJ4LIIuaRfhvDk3NjF3zmUxz2SE/DRscD5E=","zh/scenarios/index.json":"sha256-xEWBS+C0tuYM6sTGLIqBgYkp8OXo0pofpMrAwtLLerA=","zh/tests/index.json":"sha256-bvlUmBxkyPzhEy4UQhSk+ajwpduxcZFJsLnsO9APNNw=","zh/tests/test-01-obiazannosti.json":"sha256-OM2Jv2LTtWEnu/TUwjCJk9WRERIMmOIc3oOaLuNzru8=","zh/tests/test-02-algoritm.json":"sha256-phqTd2472xWJISAcQZdJ+gdaPp4lfCa7HbCJCTj/2Lw=","zh/tests/test-03-slr-and.json":"sha256-bEdkgUNVBgMJh5jR+1wJUa3TFvZHOjnm3Yp/RfP3ai0=","zh/tests/test-04-krovotecheniya.json":"sha256-ZYmN/i0duFwC3R5y38a1bwKA03vZqH4Hc06/4/fGif0=","zh/tests/test-05-situacii.json":"sha256-A1jFbp8rWEIjcW8/h5stNIeFgoFcun0Tqg4epRSScTk=","zh/tests/topic-01.json":"sha256-JX3Xjfyfy0okZSZlETQr9VV0RUHAJHbvOMfdyIbkU2I=","zh/tests/topic-02.json":"sha256-iSvMj6uPpLZgd24RxGXmXr9tBU7XWCmXwUUzgrEwYEw=","zh/tests/topic-03.json":"sha256-5BcKX/+zC9n3Sz5fh2rfC9RY9qb70TBgEYAgACYOs0o=","zh/tests/topic-04.json":"sha256-rcx/CHvlHrTwE/hEMpkQBPOrJv+nLLBnvrKaRnWB9N8=","zh/tests/topic-05.json":"sha256-vn7g9R0Qph1+lXj4afm1WrdlIHtwFG6/IjdAv4cLsPQ=","zh/tests/topic-06.json":"sha256-XuSMfUtunpOA3FxhJjIz0lf5YhxrbYs/sKdYjm15fb4=","zh/tests/topic-07.json":"sha256-dNFMQK3DmfpS8om30Rs+d4Rtlom/TH2iYwfx+kVvDvM=","zh/tests/topic-08.json":"sha256-JtkzigoqovX2Z068V9JCcvO6oqFvI7FKyMANmxm2phI=","zh/tests/topic-09.json":"sha256-MoG6mixB3E0WNO/cHvQQpuDyUTHG5rxBnmzVQXi6XlU=","zh/tests/topic-10.json":"sha256-sGcFn2aBP0jHl9lNwJn14N9T3c70MkepN2gDSkdS72s=","zh/tests/topic-11.json":"sha256-lwc5BcL9gFBsVvQg/PqneV17mtFuwag4o8dU9iy4fMs=","zh/tests/topic-12.json":"sha256-B26MNiHji+FkBW+qvATON75BnTB3C9uEB+V97hUEQzw=","zh/tests/topic-13.json":"sha256-Jp1BduzP1YCCSRw74br6i8tMQZc2EtpaIDpczs7w68o=","zh/tests/topic-14.json":"sha256-lgHPbnpTHWSPSCQ58PVlmZ///r55PmhTjzHZ11wPbmo=","zh/tests/topic-15.json":"sha256-SAHyCgjAXeKhvVmiUt0oMJvWpHL/ZGi0ojFWcEc7Q5I=","zh/tests/topic-16.json":"sha256-SXOG5zi4YbuwhtEETPP/M8BZnP+J8kAy3b+nIbFUd1k="};
  // This number is replaced by the trusted release signing tool. It is a
  // declared page-copy version, not a network update check.
  const declaredVersion = "2027.01.01.6";
  const official = "https://clashroalartemon-max.github.io/first-aid-multitool/";
  const root = new URL("./", location.href);
  const local = location.hostname==="localhost" || location.hostname==="127.0.0.1" || location.hostname==="[::1]";
  const app = root.href==="https://appassets.androidplatform.net/first-aid-multitool/" || root.href==="https://clashroalartemon-max.github.io/assets/www/";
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
      await readRelease();
      if(!this.sensitive) fail();
    },
    // Read-only metadata from the same pinned signature verifier. Never read or
    // expose application records. Android verifies the same signed files directly from the APK.
    async inspectRelease(signal){
      if(!this.sensitive || !crypto.subtle) fail();
      const payload=await readRelease(signal);
      if(!this.sensitive || !payload.files || !payload.images) fail();
      return Object.freeze({version:payload.version,
        keyTag:publicKey.slice(-25),files:Object.freeze({...payload.files}),
        images:Object.freeze({...payload.images})});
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
  function temporaryJournalHasRecords(){
    const journal=window.PP_CLASSROOM_APP;
    return Boolean(journal?.isTemporary?.() && journal.getState?.()?.sessions?.length);
  }
  function warn(refreshLocale=false){
    if(framed) return;
    let alert=document.getElementById("trust-alert");
    if(alert && !refreshLocale) return;
    if(!alert){
      alert=document.createElement("aside");
      alert.id="trust-alert";
      alert.setAttribute("role","alert");
      const a=document.createElement("a");
      a.href=official;a.textContent=official;
      alert.append(document.createTextNode("")," ",a);
      document.body.prepend(alert);
    }
    if(assetError && window.PP_PROTOCOL?.hasUnsavedChanges()){
      alert.firstChild.nodeValue=t(
        "Файл не прошёл проверку или не загрузился. В протоколе есть несохранённые изменения. Скопируйте или распечатайте черновик до перезагрузки. Не вводите ключи.",
        "A file failed to load or verify. Copy or print the unsaved protocol before reloading. Do not enter keys.",
        "文件加载或验证失败。请在刷新前复制或打印未保存的记录。请勿输入密钥。");
      return;
    }
    if(assetError && temporaryJournalHasRecords()){
      alert.firstChild.nodeValue=t(
        "Файл не загрузился или не прошёл проверку. Часть записей журнала хранится только во вкладке. Перед обновлением скачайте и проверьте резервную копию JSON. Если файл не скачался, оставьте вкладку открытой. Не вводите ключи.",
        "A file failed to load or verify. Some journal records are stored only in this tab. Before reloading, download and check a JSON backup. If it does not download, keep this tab open. Do not enter keys.",
        "文件加载或验证失败。部分日志记录只保存在此标签页。刷新前请下载并检查 JSON 备份。如果未能下载，请保持此标签页打开。请勿输入密钥。");
      return;
    }
    alert.firstChild.nodeValue=assetError ?
      t("Файл не загрузился или не прошёл проверку. Обновите страницу. Не вводите ключи.",
        "A file failed to load or verify. Reload the page. Do not enter keys.",
        "文件加载或验证失败。请刷新页面，不要输入密钥。"):
      t("Адрес отличается от официального. Не вводите пароли и ключи.",
        "This is not the official address. Do not enter passwords or keys.",
        "当前地址与官方网址不符。请勿输入密码或密钥。");
  }
  async function readRelease(signal) {
    const r=await fetch(new URL("release.json",root),{cache:"no-store",credentials:"omit",mode:"same-origin",redirect:"error",...(signal?{signal}:{})});
    if(!r.ok || r.redirected) fail();
    const record=await r.json();
    if(record.key!==publicKey || record.payload?.site!==official || record.payload?.format!=="first-aid-release-1" || record.payload?.version!==declaredVersion) fail();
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
    const localized=[];
    function add(tag,text){
      const el=document.createElement(tag);
      if(typeof text==="function"){
        const update=()=>{el.textContent=text();};
        localized.push(update);
        update();
      } else el.textContent=text;
      controls.append(el);
      return el;
    }
    let status, message;
    function setMessage(next){
      message=next;
      status.textContent=message();
    }
    document.addEventListener("pp:knowledge-locale",()=>{
      localized.forEach(update=>update());
      if(status && message) status.textContent=message();
      if(document.getElementById("trust-alert")) warn(true);
    });
    const caption=add("strong",()=>trustedAddress?t("Официальный адрес · HTTPS","Official address · HTTPS","官方网址 · HTTPS"):
      app?t("Локальная версия Android","Local Android version","Android 本地版本"):
      local?t("Локальная проверка","Local preview","本地预览"):
      t("Адрес не совпадает","Address mismatch","地址不符"));
    if(!trustedAddress && !local && !app) caption.className="trust-error";
    if(app){
      add("p",()=>t("Этот экран входит в APK. Для проверки веб-версии откройте официальный сайт в браузере.",
        "This page is packaged in the APK. To verify the website, open it in a browser.",
        "此页面位于 APK 中。如需验证网站，请在浏览器中打开官网。"));
      return;
    }
    if(!crypto.subtle || !window.isSecureContext) {
      add("p",()=>t("Проверка подписи недоступна.","Signature verification unavailable.","无法验证签名。"));return;
    }
    add("p",()=>t("Отпечаток ключа выпуска · SHA-256","Release key fingerprint · SHA-256","发布密钥指纹 · SHA-256"));
    const pin=add("code","…");
    digest(bytes(publicKey)).then(d=>{pin.textContent=hex(d);});
    add("p",()=>t("Сверьте отпечаток с тем, который вы получили отдельно. Сертификат HTTPS можно посмотреть в сведениях о подключении в браузере.",
      "Compare this fingerprint with the one you received separately. View the HTTPS certificate in your browser’s connection details.",
      "请与通过其他渠道取得的指纹核对。可在浏览器连接信息中查看 HTTPS 证书。"));
    const source=add("a",()=>t("Подписанный список файлов","Signed file list","已签名的文件清单"));
    source.href="release.json";source.download="first-aid-release.json";
    const repo=add("a",()=>t("Проверка вне сайта","Independent verification","独立验证"));
    repo.href="https://github.com/clashroalartemon-max/first-aid-multitool/blob/main/SECURITY.md";
    repo.target="_blank";repo.rel="noopener noreferrer";
    if(!trustedAddress && !local) return;
    const run=add("button",()=>t("Проверить страницу","Verify this page","验证当前页面"));
    const full=add("button",()=>t("Проверить офлайн-комплект","Verify offline package","验证离线资源包"));
    run.type=full.type="button";
    status=add("p","");
    setMessage(()=>t("Подпись пока не проверена.","Signature not checked yet.","尚未验证签名。"));
    status.setAttribute("role","status");
    async function check(all){
      const trigger=all?full:run,startedFocused=document.activeElement===trigger;
      let movedFocus=false;
      const onFocus=event=>{if(event.target!==trigger && event.target!==document.body)movedFocus=true;};
      if(startedFocused)document.addEventListener("focusin",onFocus);
      run.disabled=full.disabled=true;
      status.className="";
      setMessage(()=>t("Проверяю подпись…","Verifying signature…","正在验证签名…"));
      let timedOut=false;
      // This interactive verification may cover hundreds of files. Bound
      // each manifest/batch wait, not the entire successful operation, and
      // abort any remaining sibling requests when a batch fails.
      async function bounded(task){
        const controller=new AbortController();
        const deadline=setTimeout(()=>{timedOut=true;controller.abort();},15000);
        try{
          const result=await task(controller.signal);
          if(controller.signal.aborted)fail();
          return result;
        }finally{
          clearTimeout(deadline);
          controller.abort();
        }
      }
      try {
        const payload=await bounded(signal=>readRelease(signal));
        const files=payload.files;
        const requested=all?Object.keys(files):[...new Set([page,"sw.js",
          ...Array.from(document.querySelectorAll("script[src],link[rel=stylesheet]"),el=>cleanPath(el.src||el.href))])];
        let count=0;
        setMessage(()=>count+" / "+requested.length);
        for(let i=0;i<requested.length;i+=6) {
          await bounded(signal=>Promise.all(requested.slice(i,i+6).map(async path=>{
            const expected=files[path];
            if(!expected || !/^[a-z0-9._/-]+$/.test(path) || cleanPath(path)!==path) fail();
            const r=await fetch(new URL(path,root),{mode:"same-origin",cache:"no-store",credentials:"omit",redirect:"error",signal});
            if(!r.ok || r.redirected || encode(await digest(await r.arrayBuffer()))!==expected) fail();
            count++;
          })));
          setMessage(()=>count+" / "+requested.length);
        }
        if(assetError) fail();
        setMessage(()=>{
          const extra=all?t(" Дополнительные иллюстрации проверяются при загрузке через офлайн-модуль.",
            " Additional images are checked when loaded by the service worker.",
            " 其余插图由离线服务在加载时验证。"):"";
          return t("Подпись верна. Совпало файлов","Signature valid. Matching files","签名有效。文件匹配数")+
            " "+count+" / "+requested.length+" · "+payload.version+" · "+
            t("Проверена доступная копия, в том числе из офлайн-кэша.","Checks the available copy, which may be cached.","验证的是当前可用副本，可能来自离线缓存。")+extra;
        });
      } catch {
        rejectAssets();
        status.className="trust-error";
        setMessage(()=>timedOut?t(
          "Подлинность не подтверждена: ожидание ответа истекло. Сохраните или выгрузите несохранённые данные, обновите страницу и повторите проверку при доступной связи. Не вводите ключи.",
          "Authenticity was not confirmed: the response timed out. Save or export unsaved work, reload the page and retry when a connection is available. Do not enter keys.",
          "真实性尚未确认：响应超时。请保存或导出未保存的内容，刷新页面并在网络可用后重试。请勿输入密钥。"):
          t("Подлинность не подтверждена. Проверьте подключение и адрес. До успешной проверки не вводите ключи.",
          "Verification failed. Check your connection and the address. Do not enter keys until verification succeeds.",
          "验证失败。请检查连接和网址，验证成功前请勿输入密钥。"));
      } finally {
        run.disabled=full.disabled=false;
        if(startedFocused){
          document.removeEventListener("focusin",onFocus);
          // Native disabled buttons may lose keyboard focus. Restore only
          // when verification began there and the user did not move away.
          if(!movedFocus && document.activeElement===document.body && trigger.isConnected)
            trigger.focus({preventScroll:true});
        }
      }
    }
    run.onclick=()=>check(false);
    full.onclick=()=>check(true);
  }
  function requestConfirmedReload(){
    // No automatic reload of exercises, draft forms or temporary journals.
    if(!window.confirm(t(
      "Перезагрузка может прервать упражнение или удалить несохранённые записи. Убедитесь, что необходимые данные сохранены или выгружены. Обновить страницу сейчас?",
      "Reloading can interrupt an exercise or discard unsaved records. Ensure required data has been saved or exported. Reload this page now?",
      "刷新可能中断练习或丢失未保存的记录。请确认必要数据已保存或导出。现在刷新页面吗？"))) return;
    location.reload();
  }

  function mountUpdatePanel(){
    if(framed || app || (!trustedAddress && !local)) return;
    const host=document.getElementById("site-trust");
    if(!host || document.getElementById("site-update-panel")) return;
    const worker=window.PP_PWA_UPDATE;
    const section=document.createElement("section");
    section.id="site-update-panel";
    section.className="container";
    section.setAttribute("aria-labelledby","site-update-title");
    const title=document.createElement("h2");
    title.id="site-update-title";
    const copy=document.createElement("p");
    const verification=document.createElement("p");
    verification.setAttribute("aria-live","polite");
    const status=document.createElement("p");
    status.setAttribute("role","status");
    status.setAttribute("aria-live","polite");
    const actions=document.createElement("div");
    actions.className="site-update-actions";
    const check=document.createElement("button"),reload=document.createElement("button");
    check.type=reload.type="button";
    check.className=reload.className="btn secondary";
    reload.hidden=true;
    actions.append(check,reload);
    section.append(title,copy,verification,status,actions);
    host.insertAdjacentElement("beforebegin",section);
    let signatureState=assetError?"failed":"unchecked", manual=false;
    let slowCheckTimer=null,slowCheck=false,slowCheckPhase=null,restoreSlowFocus=false;
    function trackSlowCheck(info){
      // Checking the worker script and preparing its signed assets are distinct
      // native operations. Either can wait; measure each phase separately.
      if(info.phase!==slowCheckPhase){
        if(slowCheckTimer!==null)clearTimeout(slowCheckTimer);
        slowCheckTimer=null;slowCheck=false;slowCheckPhase=info.phase;
      }
      if((info.phase==="checking" || info.phase==="installing") && slowCheckTimer===null && !slowCheck){
        const phase=info.phase;
        slowCheckTimer=setTimeout(()=>{
          slowCheckTimer=null;
          if(worker?.snapshot().phase===phase){slowCheck=true;render();}
        },15000);
      }
    }
    function render(info=worker?.snapshot() || {phase:"unsupported",busy:false}){
      const wasSlow=slowCheck,reloadFocused=document.activeElement===reload;
      trackSlowCheck(info);
      title.textContent=t("Версия и обновления","Version and updates","版本与更新");
      copy.textContent=t("Заявленный номер открытой копии: ","Declared version of this open copy: ","当前打开副本的声明版本：")+declaredVersion;
      const signatureMessages={
        unchecked:()=>t("Подпись списка этой копии отдельно не проверялась.","The signature of this copy’s file list has not been checked separately.","本副本的文件清单签名尚未单独验证。"),
        checking:()=>t("Проверяю подпись списка открытой копии…","Checking the signature of this open copy’s file list…","正在验证当前副本的文件清单签名…"),
        verified:()=>t("Подпись списка открытой копии подтверждена: ","File list signature of this open copy verified: ","当前副本的文件清单签名已验证：")+declaredVersion+
          t(". Список мог быть получен из офлайн-кэша; это не проверка последней версии в сети.",". The list may have been cached; this does not establish the latest online version.","。清单可能来自离线缓存；这不能证明它是网上的最新版本。"),
        unavailable:()=>t("Подпись списка открытой копии не проверена: ожидание ответа истекло. Повторите проверку при доступной связи.","The open copy’s file list signature was not checked: the response timed out. Retry when a connection is available.","当前副本的文件清单签名尚未验证：响应超时。网络可用后请重试。"),
        failed:()=>t("Не удалось отдельно подтвердить подпись списка открытой копии. Повторите проверку подлинности после обновления страницы.","Unable to verify the signature of this open copy’s file list separately. Verify authenticity again after reloading.","无法单独验证当前副本的文件清单签名。刷新页面后请重新验证。")
      };
      verification.textContent=signatureMessages[signatureState]();
      const phaseMessages={
        idle:()=>t("Можно проверить наличие новой копии сайта.","You can check whether a new site copy is available.","可以检查网站是否有新副本。"),
        checking:()=>slowCheck?t(
          "Проверка обновления занимает больше обычного. Браузер ещё ждёт ответ. Можно продолжать работу или сохранить данные и обновить страницу. Перезагрузка не отменяет проверку браузера.",
          "Update checking is taking longer than usual. The browser is still waiting for a response. You can continue working, or save your work and reload the page. Reloading does not cancel the browser's check.",
          "更新检查耗时比平时更长。浏览器仍在等待响应。您可以继续工作，或保存内容后刷新页面。刷新不会取消浏览器的检查。"):
          t("Браузер проверяет обновление…","The browser is checking for an update…","浏览器正在检查更新…"),
        installing:()=>slowCheck?t(
          "Подготовка офлайн-копии занимает больше обычного. Браузер ещё ждёт окончания подготовки. Можно продолжать работу или сохранить данные и обновить страницу. Перезагрузка не отменяет подготовку браузером.",
          "Preparing the offline copy is taking longer than usual. The browser is still waiting for preparation to finish. You can continue working, or save your work and reload the page. Reloading does not cancel the browser's preparation.",
          "准备离线副本耗时比平时更长。浏览器仍在等待准备完成。您可以继续工作，或保存内容后刷新页面。刷新不会取消浏览器的准备过程。"):
          t("Браузер подготавливает новую офлайн-копию. Дождитесь окончания подготовки; не закрывайте незаписанные данные.","The browser is preparing a new offline copy. Wait for preparation to finish; keep unsaved work open.","浏览器正在准备新离线副本。请等待准备完成，并保留未保存的内容。"),
        available:()=>t("Браузер переключился на новую копию. Номер новой версии будет подтверждён после перезагрузки и проверки подписи. Сохраните незаписанные данные перед обновлением.","The browser has switched to a new copy. Its version number can be confirmed after reloading and verifying the signature. Save unsaved work before reloading.","浏览器已切换到新副本。刷新并验证签名后才能确认其版本号。刷新前请保存未保存的内容。"),
        offline:()=>t("Браузер сообщает об отсутствии сети. Доступна только открытая или сохранённая копия; наличие обновлений не проверено.","The browser reports it is offline. Only the open or cached copy is available; updates have not been checked.","浏览器报告当前离线。仅可使用已打开或已缓存的副本；尚未检查更新。"),
        error:()=>t("Не удалось проверить или подготовить обновление. Открытая копия не заменена этой проверкой. Попробуйте снова после проверки связи.","Unable to check or prepare an update. This check has not replaced the open copy. Check your connection and try again.","无法检查或准备更新。本次检查未替换已打开的副本。请确认网络连接后重试。"),
        unchanged:()=>t("Браузер не сообщил о новой копии при этой проверке. Это не гарантирует, что открыта последняя версия.","The browser did not report a new copy during this check. This does not guarantee that the open copy is the latest version.","本次检查中浏览器未报告新副本。这并不保证当前副本是最新版本。"),
        unsupported:()=>t("Ручная проверка обновления недоступна в этом браузере или копии.","Manual update checking is unavailable in this browser or copy.","此浏览器或副本不支持手动检查更新。")
      };
      status.textContent=(phaseMessages[info.phase] || phaseMessages.unsupported)();
      check.textContent=t("Проверить обновление","Check for update","检查更新");
      check.disabled=!worker || info.busy || manual || info.phase==="available";
      reload.textContent=t("Обновить страницу","Reload page","刷新页面");
      // An installed update, or a failed pinned-list check after a stale
      // first install, needs an explicit safe recovery action. An integrity
      // failure must never show the earlier positive badge as current.
      // Slow native checking or preparation cannot be cancelled by this page. Offer
      // the existing explicit, confirmed reload without claiming completion
      // or enabling a duplicate browser update check.
      reload.hidden=!slowCheck && info.phase!=="available" && (signatureState!=="failed" || info.busy);
      if(wasSlow&&reload.hidden&&reloadFocused)restoreSlowFocus=true;
      if(restoreSlowFocus&&!check.disabled){
        if(document.activeElement===document.body || document.activeElement===reload)check.focus({preventScroll:true});
        restoreSlowFocus=false;
      }
    }
    check.addEventListener("click",async()=>{
      if(!worker || manual || worker.snapshot().busy || worker.snapshot().phase==="available") return;
      const startedFocused=document.activeElement===check;
      let movedFocus=false;
      const onFocus=event=>{if(event.target!==check && event.target!==document.body) movedFocus=true;};
      if(startedFocused) document.addEventListener("focusin",onFocus);
      manual=true;signatureState="checking";render();
      // A version obtained here is tied to this page's pinned signing key;
      // it is not inferred from the browser's network/update callback.
      const checkTask=worker.check();
      let inspectionAbort,inspectionDeadline;
      // Only this read-only manual inspection is bounded. Authorization and
      // the browser's signed installation continue to fail closed independently.
      try{
        inspectionAbort=new AbortController();
        inspectionDeadline=setTimeout(()=>inspectionAbort.abort(),15000);
        const payload=await window.PP_TRUST.inspectRelease(inspectionAbort.signal);
        if(inspectionAbort.signal.aborted || payload.version!==declaredVersion || !window.PP_TRUST.sensitive) fail();
        signatureState="verified";
      }catch(_){signatureState=inspectionAbort?.signal.aborted && window.PP_TRUST.sensitive?"unavailable":"failed";}
      finally {clearTimeout(inspectionDeadline);render();}
      try{await checkTask;}finally{
        manual=false;render();
        if(startedFocused){
          document.removeEventListener("focusin",onFocus);
          // Disabling a focused native button during the check can move
          // focus to body. Restore it only if the user did not move away.
          if(!movedFocus && !check.disabled && document.activeElement===document.body)
            check.focus({preventScroll:true});
        }
      }
    });
    reload.addEventListener("click",requestConfirmedReload);
    if(worker) worker.subscribe(render);
    window.addEventListener("pp:trust-error",()=>{
      signatureState="failed";
      render();
    });
    document.addEventListener("pp:knowledge-locale",()=>render());
    render();
  }
  document.addEventListener("DOMContentLoaded",mount,{once:true});
  document.addEventListener("DOMContentLoaded",mountUpdatePanel,{once:true});
  // A new signed Service Worker may take control before the previous valid
  // page is reloaded. Announce that transition without changing its pinned
  // key or silently discarding in-progress exercises / temporary records.
  function showUpdateNotice(recovery=false){
    if(framed || (!trustedAddress && !local && !app)) return;
    if(!document.body){
      document.addEventListener("DOMContentLoaded",()=>showUpdateNotice(recovery),{once:true});
      return;
    }
    const id=recovery?"site-recovery-notice":"site-update-notice";
    if(document.getElementById("site-update-notice") || document.getElementById(id)) return;
    // An actual replacement supersedes the earlier first-install recovery notice.
    const prior=!recovery&&document.getElementById("site-recovery-notice");
    const restoreFocus=Boolean(prior && prior.contains(document.activeElement));
    if(prior)prior.remove();
    const notice=document.createElement("aside");
    notice.id=id;
    notice.className="notice warn";
    const message=document.createElement("p");
    message.setAttribute("role","status");
    message.setAttribute("aria-live","polite");
    const reload=document.createElement("button");
    reload.type="button";
    reload.className="btn secondary";
    function localize(){
      notice.setAttribute("aria-label",recovery?t("Восстановление страницы","Page recovery","页面恢复"):t("Обновление сайта","Site update","网站更新"));
      message.textContent=recovery?t(
        "Браузер подготовил офлайн-копию. В открытой странице файл не загрузился или не прошёл проверку. Сохраните черновики перед перезагрузкой, затем проверьте подпись открытой копии.",
        "The browser prepared an offline copy. A file in the open page failed to load or verify. Save drafts before reloading, then verify the signature of the open copy.",
        "浏览器已准备离线副本。当前页面中的文件未能加载或验证。请在刷新前保存草稿，然后验证打开副本的签名。"):t(
        "Новая версия сайта готова. Открытая страница может оставаться прежней. Завершите упражнение или сохраните незаписанные данные, затем обновите страницу и проверьте подпись.",
        "A new site version is ready. This page may still show the previous version. Finish any exercise or save unsaved data, then reload the page and check its signature.",
        "网站新版本已就绪。当前页面可能仍显示旧版本。请先完成练习或保存未保存的数据，再刷新页面并验证签名。");
      reload.textContent=t("Обновить страницу","Reload page","刷新页面");
    }
    reload.addEventListener("click",requestConfirmedReload);
    localize();
    notice.append(message,reload);
    document.body.prepend(notice);
    if(restoreFocus)reload.focus({preventScroll:true});
    document.addEventListener("pp:knowledge-locale",localize);
  }
  // A prior PWA cache can serve obsolete files on the first update.
  let previousController=navigator.serviceWorker?.controller;
  if(navigator.serviceWorker) navigator.serviceWorker.addEventListener("controllerchange",()=>{
    const nextController=navigator.serviceWorker.controller;
    const isUpgrade=Boolean(previousController && nextController && previousController!==nextController);
    if(nextController) previousController=nextController;
    if(isUpgrade){
      showUpdateNotice();
      // Unknown forms can contain drafts outside the journal/player guards.
      // An actual update always leaves the decision to the user, even if
      // a resource failed while the old page was waiting for activation.
      if(assetError && document.body) warn(true);
      return;
    }
    if(!nextController || !assetError) return;
    // First control after a resource failure is not a newer-version claim.
    // Generic forms may hold unsaved work even when no input is focused;
    // initial repair, like an actual update, must be explicitly confirmed.
    if(document.body)warn(true);
    showUpdateNotice(true);
  });
})();
