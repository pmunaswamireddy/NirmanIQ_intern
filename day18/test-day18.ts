import assert from 'node:assert';
import {
  KPI_STATS,
  WEEKLY_PROGRESS,
  TOWER_COMPARISON,
  RISK_META,
  calcWeeklyChange,
} from './src/data/dashboard.data.ts';

function runTests(){
  console.log('--- STARTING DAY 18: CHARTS, DASHBOARDS & DATA VISUALIZATION TEST SUITE ---');

  // Test 1: KPI Cards completeness
  console.log('Running Test 1: Verifying KPI stat cards...');
  assert.strictEqual(KPI_STATS.length,3,'Must have 3 KPI stat cards');
  assert.deepStrictEqual(
    KPI_STATS.map((k)=>k.label),
    ['Total Projects','Active Towers','Floors Completed'],
    'KPI labels must match spec'
  );
  console.log('✓ Test 1: All 3 KPI stat cards verified');

  // Test 2: Weekly % change helper (positive, negative, zero)
  console.log('Running Test 2: Verifying weekly delta calculations...');
  const up=calcWeeklyChange(14,12);
  assert.strictEqual(up.trend,'up');
  assert.strictEqual(up.changePct,16.7);
  const down=calcWeeklyChange(38,40);
  assert.strictEqual(down.trend,'down');
  assert.strictEqual(down.changePct,-5);
  const flat=calcWeeklyChange(10,0);
  assert.strictEqual(flat.trend,'flat');
  console.log('✓ Test 2: Weekly % change and up/down trend math verified');

  // Test 3: Weekly progress series structure
  console.log('Running Test 3: Verifying weekly progress chart series...');
  assert(WEEKLY_PROGRESS.length>=6,'Should have multi-week trend points');
  for(const pt of WEEKLY_PROGRESS){
    assert(pt.planned>=0&&pt.planned<=100,'Planned % must be 0-100');
    assert(pt.actual>=0&&pt.actual<=100,'Actual % must be 0-100');
  }
  console.log(`✓ Test 3: Verified ${WEEKLY_PROGRESS.length} weekly progress points within 0-100% bounds`);

  // Test 4: Monotonic cumulative progress check
  console.log('Running Test 4: Verifying cumulative progress progression...');
  for(let i=1;i<WEEKLY_PROGRESS.length;i++){
    assert(WEEKLY_PROGRESS[i].planned>=WEEKLY_PROGRESS[i-1].planned,'Planned % must be non-decreasing');
    assert(WEEKLY_PROGRESS[i].actual>=WEEKLY_PROGRESS[i-1].actual,'Actual % must be non-decreasing');
  }
  console.log('✓ Test 4: Weekly planned and actual series are monotonically non-decreasing');

  // Test 5: Tower comparison dataset integrity
  console.log('Running Test 5: Verifying tower comparison dataset...');
  assert(TOWER_COMPARISON.length>=4,'Must include multiple towers for comparison');
  for(const t of TOWER_COMPARISON){
    assert(t.progress>=0&&t.progress<=100,'Tower progress must be 0-100');
    assert(t.floorsDone<=t.totalFloors,'Floors done cannot exceed total floors');
  }
  console.log(`✓ Test 5: Verified ${TOWER_COMPARISON.length} tower comparison records`);

  // Test 6: Risk level color & label mapping
  console.log('Running Test 6: Verifying risk level metadata...');
  const levels=['ON_TRACK','AT_RISK','CRITICAL'] as const;
  const colors=new Set(levels.map((l)=>RISK_META[l].color));
  assert.strictEqual(colors.size,3,'Each risk level must have a distinct color');
  for(const l of levels){
    assert(RISK_META[l].label.length>0,'Risk level must have an accessible text label');
  }
  console.log('✓ Test 6: Distinct colors and accessible labels verified for all risk levels');

  // Test 7: Tower risk filtering
  console.log('Running Test 7: Verifying tower risk filtering...');
  const atRisk=TOWER_COMPARISON.filter((t)=>t.risk==='AT_RISK');
  assert(atRisk.length>0,'Should have AT_RISK towers');
  assert(atRisk.every((t)=>t.risk==='AT_RISK'),'Filtered towers must match AT_RISK');
  console.log(`✓ Test 7: Risk filtering returned ${atRisk.length} AT_RISK towers`);

  // Test 8: Floor completion consistency
  console.log('Running Test 8: Verifying KPI floor count vs positive trend...');
  const floorsKpi=KPI_STATS.find((k)=>k.id==='floors-completed');
  assert(floorsKpi&&floorsKpi.value>floorsKpi.prevWeekValue,'Floors completed should show positive weekly progress');
  console.log('✓ Test 8: Floors Completed KPI delta verified');

  console.log('============================================================');
  console.log('ALL DAY 18 CHARTS & DASHBOARD TESTS PASSED! (8/8 clean)');
  console.log('============================================================');
}

runTests();
