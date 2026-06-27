const firewall = require('./backend/firewall');

async function test() {
  console.log('====================================================');
  console.log('   NetShield Firewall Rule Diagnostic Test          ');
  console.log('====================================================');
  console.log('Attempting to create a test firewall rule...');
  console.log('PLEASE CLICK "YES" ON THE WINDOWS UAC PROMPT THAT APPEARS.');
  console.log('----------------------------------------------------');

  try {
    const dummyPath = 'C:\\Program Files\\NetShieldTest\\test_app.exe';
    const result = await firewall.blockApplication(dummyPath, 'NetShieldTestApp');
    console.log('1. Execution Result:', result);
    
    console.log('----------------------------------------------------');
    console.log('Querying Windows Defender Firewall for NetShield rules...');
    const rules = await firewall.getNetShieldRules();
    console.log('2. Registered NetShield Rules:', JSON.stringify(rules, null, 2));
    
    // Clean up the test rule
    console.log('----------------------------------------------------');
    console.log('Cleaning up the test rule...');
    const resetResult = await firewall.resetApplication(dummyPath);
    console.log('3. Cleanup Result:', resetResult);
    
    console.log('====================================================');
    console.log('   Diagnostic Test Completed Successfully!           ');
    console.log('====================================================');
  } catch (err) {
    console.error('\n[ERROR] Diagnostic test failed!');
    console.error('Error Details:', err.message);
    console.log('====================================================');
  }
}

test();
