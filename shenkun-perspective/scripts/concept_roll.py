#!/usr/bin/env python3
"""沈坤·偶然概念库 —— 掷骰取词器
用法：
  python concept_roll.py                 # 随机掷 4 次
  python concept_roll.py --dice 5312     # 指定 4 个数字(表列行词)
  python concept_roll.py --repeat 3      # 连掷 3 组（多概念并行）
  python concept_roll.py --seed 42       # 可复现
数字含义：第1位=表(1-6) 第2位=列(1-6) 第3位=行(1-6) 第4位=该格第几个词(1-6)
铁律：词必须是偶然抽到的，不许主观挑，一挑就废。
"""
import json, os, random, argparse

HERE = os.path.dirname(os.path.abspath(__file__))
LIB = os.path.normpath(os.path.join(HERE, "..", "references", "tools", "concept-library.json"))

def load():
    with open(LIB, encoding="utf-8") as f:
        return json.load(f)["tables"]

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dice", help="4 digits like 5312 (表列行词); omit for random")
    ap.add_argument("--seed", type=int)
    ap.add_argument("--repeat", type=int, default=1)
    a = ap.parse_args()
    tables = load()
    for i in range(a.repeat):
        if a.dice:
            d = [int(x) for x in a.dice]
            if len(d) != 4 or any(x < 1 or x > 6 for x in d):
                print("dice 必须是 4 个 1-6 的数字，如 5312"); return
        else:
            if a.seed is not None:
                random.seed(a.seed + i)
            d = [random.randint(1, 6) for _ in range(4)]
        t, c, r, k = d
        try:
            word = tables[t - 1][r - 1][c - 1][k - 1]
        except IndexError:
            print(f"{''.join(map(str,d))}: 越界"); continue
        print(f"{''.join(map(str, d))}  表{t}·列{c}·行{r}·词{k}  =>  【{word}】")

if __name__ == "__main__":
    main()
