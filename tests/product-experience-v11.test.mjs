import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {transformSync} from 'esbuild';
const load=async file=>import('data:text/javascript;base64,'+Buffer.from(transformSync(readFileSync(file,'utf8'),{loader:'ts',format:'esm'}).code).toString('base64'));
const {guestHintKey,shouldShowGuestHint,mobileInstallHelp}=await load('lib/guest-engagement.ts');
const {spanishText}=await load('lib/spanish-ui.ts');

test('onboarding is only for a ready, unsaved guest and honors persistent dismissal',()=>{
 assert.equal(guestHintKey,'rmt-guest-save-hint-v1');
 const ready={dismissed:false,guest:true,savedCount:0,canSave:true};
 assert.equal(shouldShowGuestHint(ready),true);
 for(const state of [{dismissed:null},{dismissed:true},{guest:false},{savedCount:1},{canSave:false}])
   assert.equal(shouldShowGuestHint({...ready,...state}),false);
});
test('manual home-screen instructions are offered for supported mobile browser families only',()=>{
 const safari='Mozilla/5.0 Version/18.1 Mobile/abc Safari/604.1';
 assert.equal(mobileInstallHelp('iPhone '+safari,'iPhone',5),'ios');
 assert.equal(mobileInstallHelp(safari,'MacIntel',5),'ios');
 assert.equal(mobileInstallHelp(safari,'MacIntel',0),null);
 assert.equal(mobileInstallHelp('iPhone CriOS/123 Safari/604.1','iPhone',5),null);
 assert.equal(mobileInstallHelp('Android 15 Chrome/143.0 Mobile','Linux',5),'android');
 assert.equal(mobileInstallHelp('Android 15; wv) Version/4.0 Chrome/143.0 Mobile','Linux',5),null);
 assert.equal(mobileInstallHelp('Android Chrome/143 SamsungBrowser/28','Linux',5),null);
});
test('engagement copy and install controls have Spanish equivalents',()=>{
 const entries=['Getting started','No account needed to save.','Use the bookmark on a project to keep it in My library.',
 'Dismiss getting started tip','First project saved on this device. Find it in My library.','Open my library',
 'Save something worth coming back to','Tap a bookmark in the directory or choose Save project on a project page. No account needed.',
 'Follow to see project updates in your personal Activity feed.',
 'Claim this listing for free. RMT reviews ownership before granting edit access.',
 'Submit a new project for review. If it’s already listed, start an ownership claim from its project page.',
 'Add to home screen','Close install instructions','Guest saves stay in this browser. Signing in is optional.',
 'Home-screen installation isn’t available right now.'];
 for(const text of entries)assert.notEqual(spanishText(text),text);
});
