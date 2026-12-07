// The floating money scene on the Overview page. Its look and animation are in styles.css (.money-scene, @keyframes moneyFloat).

export const MONEY_HERO = `
  <div class="money-scene" aria-label="Dimensional green money symbol">
    <div class="money-orbit money-orbit-one"></div>
    <div class="money-orbit money-orbit-two"></div>
    <div class="money-spark spark-one">+</div>
    <div class="money-spark spark-two">+</div>
    <div class="coin coin-one">$</div>
    <div class="coin coin-two">$</div>
    <div class="bill bill-back"><span>100</span><b>$</b><span>100</span></div>
    <div class="bill bill-front"><span>100</span><b>$</b><span>100</span></div>
    <div class="money-symbol" data-symbol="$">$</div>
    <div class="money-shadow"></div>
  </div>`;
