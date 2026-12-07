// The floating money scene on the Overview page. Its look and animation are in styles.css (.money-scene, @keyframes moneyFloat).
// This file is only the HTML. Each div is one piece of the picture, placed in 3D by its CSS class:
//   money-orbit-one / -two : the two rings around the $ (the second is dashed)
//   money-spark            : the two glowing "+" sparkles
//   coin-one / coin-two    : the two round coins
//   bill-back / bill-front : the two $100 bills, one behind the $ and one in front
//   money-symbol           : the big lime $. The only piece that moves (the moneyFloat animation).
//                            data-symbol="$" is reused by CSS to draw its white outline.
//   money-shadow           : the blurred dark oval underneath
// The order matters: later pieces are drawn on top of earlier ones.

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
