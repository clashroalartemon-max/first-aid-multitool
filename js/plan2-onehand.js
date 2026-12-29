/* Presentation-only: no storage, no network, no checklist mutation. */
(function(){
  'use strict';
  var form=document.getElementById('field-form'), controls=document.getElementById('field-onehand');
  if(!form||!controls)return;
  var radios=controls.querySelectorAll('input[name="field-hand-side"]');
  function setSide(side){
    if(side==='left'||side==='right')form.setAttribute('data-hand-side',side);
    else form.removeAttribute('data-hand-side');
  }
  radios.forEach(function(radio){radio.addEventListener('change',function(){if(radio.checked)setSide(radio.value)})});
  var standard=controls.querySelector('input[value="normal"]');
  if(standard)standard.checked=true;
  setSide('normal');
  controls.disabled=false;
  controls.hidden=false;
})();
