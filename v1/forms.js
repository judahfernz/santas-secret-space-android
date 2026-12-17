window.M ??= {}; {
const M = window.M;
M['forms.js'] = (() => { 'use strict';
const {$, api, LIVE, jingle, burstAt, esc, bell} = M['kit.js'];
const cheer = n => { jingle(); burstAt(n, 60); };
const c = $('#create'); if (c) c.onsubmit = async e => { e.preventDefault(); const b = $('button', c), v = i => $('#'+i).value.trim(); b.disabled = true; b.textContent = 'Creating…'; try { const r = await api('/api/admin/contests', {name: v('cn'), budget: v('cb'), exchangeOn: v('cd'), place: '', closeAt: v('cc') ? new Date(v('cc')).toISOString() : '', rules: v('cr'), organizerName: v('on')}); if (LIVE) { location.href = `/organizer/${r.id}?new=1`; return; } const m = $('#made'), u = `https://santassecret.space/c/${r.slug}`; m.hidden = false; m.innerHTML = `<h2>${esc(v('cn'))} 🎄</h2><p style="margin-top:.5rem">🔗 Invite link ready</p><div class="copy"><input readonly value="${esc(u)}" aria-label="Invite link"><button class="btn gold" type="button">Copy</button></div><span class="demo">Preview only: nothing was created, so this link won’t open yet.</span>`; $('button', m).onclick = async x => { try { await navigator.clipboard.writeText(u); x.target.textContent = 'Copied'; bell(1.4); } catch {} }; m.scrollIntoView({behavior: 'smooth', block: 'center'}); cheer(m); } catch (x) { $('.note', c).textContent = x.message; } b.disabled = false; b.textContent = 'Create and get my invite link'; };
const g = $('#group'); if (g) g.onsubmit = async e => { e.preventDefault(); const b = $('button', g), n = $('.note', g); b.disabled = true; try { const r = await api('/api/groups', {name: $('#gn').value.trim(), kind: $('[name=kind]:checked').value, myName: $('#gm').value.trim()}); if (LIVE) { location.href = '/g/'+r.slug; return; } n.className = 'note ok'; n.textContent = `${$('#gn').value.trim()} 🎄 Preview only: on the live site this opens your new group.`; cheer(b); } catch (x) { n.textContent = x.message; } b.disabled = false; };

return {}; })();
}
