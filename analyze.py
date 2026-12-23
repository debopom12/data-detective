"""Deterministic CSV profiling; no third-party dependencies."""
import csv
import io
import math
import statistics
from collections import Counter

MAX_BYTES = 4 * 1024 * 1024
MAX_ROWS = 25_000
MAX_COLUMNS = 100

def number(value):
    try:
        n = float(value)
        return n if math.isfinite(n) and abs(n) <= 1e100 else None
    except ValueError:
        return None

def quantile(sorted_values, p):
    k = (len(sorted_values) - 1) * p
    lo = int(k)
    hi = min(lo + 1, len(sorted_values) - 1)
    return sorted_values[lo] + (sorted_values[hi] - sorted_values[lo]) * (k - lo)

def profile(raw):
    if len(raw) > MAX_BYTES:
        raise ValueError("CSV exceeds the 4 MB limit.")
    try:
        source = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise ValueError("Save your CSV using UTF-8 encoding and try again.") from None
    try:
        reader = csv.reader(io.StringIO(source, newline=""), strict=True)
        headers = next(reader, [])
        if not headers or any(not h.strip() for h in headers):
            raise ValueError("The first row must contain non-blank column names.")
        if len(set(headers)) != len(headers):
            raise ValueError("Column names must be unique.")
        if len(headers) > MAX_COLUMNS:
            raise ValueError("CSV has more than 100 columns.")
        rows = []
        for row in reader:
            if not row:
                continue
            if len(row) != len(headers):
                raise ValueError(f"CSV row ending at line {reader.line_num} has {len(row)} fields; expected {len(headers)}.")
            rows.append(row)
            if len(rows) > MAX_ROWS:
                raise ValueError("CSV has more than 25,000 data rows.")
    except csv.Error as e:
        raise ValueError(f"Invalid CSV: {e}") from None
    n = len(rows)
    missing = 0
    profiles = []
    numeric = {}
    for i, name in enumerate(headers):
        values = [r[i] for r in rows]
        nonblank = [v for v in values if v.strip()]
        absent = n - len(nonblank)
        missing += absent
        numbers = [number(v) for v in nonblank]
        col = {
            "name": name, "missing": absent, "unique": len(set(nonblank)),
            "missing_pct": round(100 * absent / n, 2) if n else 0,
        }
        if nonblank and all(x is not None for x in numbers):
            nums = sorted(numbers)
            q1, q3 = quantile(nums, .25), quantile(nums, .75)
            iqr = q3 - q1
            lo, hi = q1 - 1.5 * iqr, q3 + 1.5 * iqr
            outliers = [x for x in nums if x < lo or x > hi] if len(nums) >= 4 else []
            min_v, max_v = nums[0], nums[-1]
            bins = [0] * (min(10, max(1, int(math.sqrt(len(nums))))) if max_v != min_v else 1)
            for x in nums:
                idx = min(len(bins)-1, int((x-min_v)/(max_v-min_v)*len(bins))) if max_v != min_v else 0
                bins[idx] += 1
            width = (max_v-min_v)/len(bins)
            col.update(type="numeric", min=min_v, max=max_v, mean=statistics.fmean(nums),
                       median=statistics.median(nums), outliers=len(outliers),
                       q1=q1, q3=q3, lower_fence=lo, upper_fence=hi,
                       distribution=[{"label": f"{min_v+width*j:.3g}–{min_v+width*(j+1):.3g}", "count": count} for j,count in enumerate(bins)])
            numeric[i] = [number(v) if v.strip() else None for v in values]
        else:
            col.update(type="text" if nonblank else "empty", outliers=0,
                       distribution=[{"label": val, "count": count} for val, count in Counter(nonblank).most_common(10)])
        profiles.append(col)
    duplicates = n - len(set(map(tuple, rows)))
    correlations = []
    # Bound quadratic pair work for wide data. Pairwise complete observations only.
    indexes = list(numeric)[:20]
    for pos, a in enumerate(indexes):
        for b in indexes[pos+1:]:
            pairs = [(x,y) for x,y in zip(numeric[a],numeric[b]) if x is not None and y is not None]
            if len(pairs) < 3:
                continue
            xs, ys = zip(*pairs)
            if min(xs) == max(xs) or min(ys) == max(ys):
                continue
            try:
                r = statistics.correlation(xs, ys)
            except (statistics.StatisticsError, ZeroDivisionError, OverflowError):
                continue
            if math.isfinite(r):
                correlations.append({"a":headers[a],"b":headers[b],"r":round(r,4),"pairs":len(pairs)})
    correlations.sort(key=lambda x: abs(x["r"]), reverse=True)
    return {"rows":n,"columns":len(headers),"missing":missing,"duplicates":duplicates,
            "missing_pct":round(100*missing/(n*len(headers)),2) if n else 0,
            "outlier_flags":sum(c["outliers"] for c in profiles),"profiles":profiles,
            "correlations":correlations[:8],"correlation_limit":len(numeric)>20,
            "preview":{"headers":headers,"rows":rows[:12]}}
