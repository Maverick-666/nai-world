export const BOARD_LIMIT = 200;

export function pearlScore(value) {
  return Number.isSafeInteger(value) && value > 0 && value <= 9999 ? value : 0;
}

function leaders(rows, key) {
  return rows.filter(row => row[key] > 0).sort((a, b) => b[key] - a[key]).slice(0, BOARD_LIMIT);
}

// 榜外玩家也能拿小游戏冠军，保留三个榜的并集，顺序仍按图鉴。
export function retainLeaders(sorted) {
  const keep = new Set([...leaders(sorted, "snakeBestScore"), ...leaders(sorted, "pearlBestScore")]);
  return sorted.filter((row, i) => i < BOARD_LIMIT || keep.has(row));
}

export function gameRanks(rows, key) {
  let rank = 0;
  return leaders(rows, key).map((row, i, list) => {
    if (row[key] !== list[i - 1]?.[key]) rank = i + 1;
    return { ...row, rank, tied: rank !== i + 1 || row[key] === list[i + 1]?.[key] };
  });
}
