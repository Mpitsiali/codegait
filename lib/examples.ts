import type { Snippet } from "./snippets.ts";

/** Built-in snippets shown in the library. Ids start with "ex-" so they never clash with saved ones. */
export const examples: Snippet[] = [
  {
    id: "ex-python-list-comprehension",
    title: "Filter and transform with a list comprehension",
    language: "Python",
    concept: "List comprehensions",
    summary:
      "A list comprehension builds a new list in one expression: [what to keep, for each item, optional filter]. " +
      "It replaces the loop-append pattern. Read it as: for each person, if they are an adult, take their title-cased name.",
    blocks: [
      {
        code: "def adult_names(people):  # people: a list of dicts",
        explain:
          'A function that takes a list of dicts like `{"name": "ada", "age": 36}` and returns a list of names.',
      },
      {
        code: '    return [p["name"].title() for p in people if p["age"] >= 18]  # keep adults, title-case names',
        explain:
          'The comprehension. Evaluation order is: loop (`for p in people`), then filter (`if age >= 18`), then the expression at the front (`p["name"].title()`) runs only for items that passed. `.title()` capitalises each word.',
      },
      {
        code: 'print(adult_names([{"name": "ada", "age": 36}, {"name": "tim", "age": 12}]))  # only ada is 18+',
        explain:
          "Calls the function with two people. Only the first passes the age filter, so only one name comes out.",
      },
    ],
    quiz: {
      question: "What does the final print() show?",
      options: ["['Ada']", "['Ada', 'Tim']", "[{'name': 'Ada'}]", "['ada']"],
      answer: 0,
      why: "tim is 12, so the filter drops him. The surviving name goes through .title(), which turns 'ada' into 'Ada'. The result is a list of strings, not dicts.",
    },
  },
  {
    id: "ex-python-dict-word-count",
    title: "Count words with a dict",
    language: "Python",
    concept: "Dicts",
    summary:
      "A dict maps keys to values, which makes it the natural tool for counting. " +
      "`dict.get(key, default)` reads a key that may not exist yet, and `sorted` with a `key` function orders the results by count.",
    blocks: [
      {
        code: "def word_counts(text):  # returns {word: count}\n    counts = {}  # empty dict to fill",
        explain: "A function that takes a string and returns a dict of `{word: how many times it appears}`. It starts empty.",
      },
      {
        code: "    for word in text.lower().split():  # lowercase, split on spaces\n        counts[word] = counts.get(word, 0) + 1  # 0 the first time\n    return counts",
        explain:
          "`.lower()` makes \"The\" and \"the\" the same word; `.split()` with no argument splits on any whitespace. `counts.get(word, 0)` returns the current count, or `0` for a word not seen yet, then one is added.",
      },
      {
        code: 'counts = word_counts("the cat and the hat and the bat")  # the: 3, and: 2, the rest 1\ntop = sorted(counts.items(), key=lambda kv: kv[1], reverse=True)  # biggest first',
        explain:
          "`.items()` gives `(word, count)` pairs. `key=lambda kv: kv[1]` sorts by the count, and `reverse=True` puts the biggest first. Words with the same count keep their original order, because Python's sort is stable.",
      },
      {
        code: "for word, n in top[:2]:  # just the top two\n    print(word, n)  # the 3, then and 2",
        explain: "`top[:2]` slices off the first two pairs, and the loop unpacks each pair into `word` and `n`. It prints `the 3`, then `and 2`.",
      },
    ],
    quiz: {
      question: "What happens if you replace the .get() line with counts[word] += 1?",
      options: [
        "KeyError on the first word",
        "Every count starts at 1 instead of 0",
        "Every count stays at 0",
        "It works exactly the same",
      ],
      answer: 0,
      why: "+= reads the old value first, and a new word has none, so the dict raises KeyError. .get(word, 0) returns 0 for a missing key instead. (collections.Counter does this counting for you.)",
    },
  },
  {
    id: "ex-python-errors",
    title: "Catch, re-raise, clean up",
    language: "Python",
    concept: "Exceptions",
    summary:
      "`try` runs code that might fail, `except` handles specific errors, `else` runs only when nothing failed, and `finally` always runs. " +
      "`raise ... from err` turns a low-level error into your own, while keeping the original as its cause.",
    blocks: [
      {
        code: "class ConfigError(Exception):  # our own error type\n    pass",
        explain:
          "Your own exception type. Callers can catch `ConfigError` without caring whether the real problem was a missing key or a bad number.",
      },
      {
        code: 'def read_port(settings):  # settings: a dict of strings\n    try:  # errors below jump to except\n        port = int(settings["port"])  # may raise KeyError or ValueError',
        explain:
          "Two things can go wrong on this one line: the key may be missing (`KeyError`), or the text may not be a number (`ValueError` from `int`).",
      },
      {
        code: '    except KeyError:  # no "port" key at all\n        raise ConfigError("port is missing") from None  # hide the KeyError\n    except ValueError as err:  # int() could not parse it\n        raise ConfigError(f"bad port: {settings[\'port\']!r}") from err  # keep the cause',
        explain:
          "Each `except` catches one error type. `from err` stores the original error as `__cause__`, so the traceback shows both. `from None` hides it on purpose. `!r` shows the value with quotes, like `'80a'`.",
      },
      {
        code: '    else:  # no exception happened\n        return port  # only if nothing was raised\n    finally:  # always, even while raising\n        print("checked port")  # runs no matter what',
        explain:
          "`else` keeps the success path out of the `try`, so a bug there is not caught by mistake. `finally` runs on every way out: return, error or re-raise.",
      },
      {
        code: 'try:\n    read_port({"port": "80a"})  # "80a" is not a number\nexcept ConfigError as err:  # one type covers both cases\n    print("config:", err, "| cause:", type(err.__cause__).__name__)  # cause is the ValueError',
        explain:
          "`\"80a\"` is not a number, so `int` raises `ValueError`, which becomes a `ConfigError`. The caller catches only `ConfigError`, and can still see what caused it.",
      },
    ],
    quiz: {
      question: "Which line is printed first?",
      options: [
        "checked port",
        "config: bad port: '80a' | cause: ValueError",
        "config: port is missing | cause: NoneType",
        "Nothing: the error is swallowed",
      ],
      answer: 0,
      why: "finally runs as the ConfigError leaves read_port, before the caller's except block receives it. So 'checked port' comes first, then the config line.",
    },
  },
  {
    id: "ex-python-generators",
    title: "Stream values with yield",
    language: "Python",
    concept: "Generators",
    summary:
      "A function with `yield` is a generator: calling it runs nothing yet. Each time a value is asked for, it runs until the next `yield`, hands the value out and pauses. " +
      "That makes endless sequences safe, as long as you only take what you need.",
    blocks: [
      {
        code: "from itertools import islice  # slices any iterator lazily",
        explain: "`islice` slices any iterator, even an endless one, without building a list first.",
      },
      {
        code: "def fibonacci():  # yield makes this a generator\n    a, b = 0, 1  # the first two numbers\n    while True:  # never ends on its own\n        yield a  # pause here and hand out a\n        a, b = b, a + b  # step forward, both at once",
        explain:
          "`a, b = b, a + b` updates both at once, using the old values on the right. The loop never ends, but that is fine: the function pauses at `yield` until the next value is requested.",
      },
      {
        code: "gen = fibonacci()  # nothing runs yet\nprint(next(gen), next(gen), next(gen))  # 0 1 1",
        explain: "Calling `fibonacci()` only creates the generator. Each `next(gen)` runs it to the next `yield`. This prints `0 1 1`.",
      },
      {
        code: "print(list(islice(gen, 5)))  # take the next 5 only",
        explain:
          "`islice(gen, 5)` takes five more values and stops, and `list` collects them. The generator carries on from where it paused.",
      },
    ],
    quiz: {
      question: "What does the last line print?",
      options: ["[2, 3, 5, 8, 13]", "[0, 1, 1, 2, 3]", "Nothing: it never finishes", "[1, 2, 3, 5, 8]"],
      answer: 0,
      why: "The generator remembers where it paused. Three values (0, 1, 1) were already taken with next(), so islice continues from 2, and stops after five.",
    },
  },
  {
    id: "ex-python-dataclasses",
    title: "Less boilerplate with dataclasses",
    language: "Python",
    concept: "Dataclasses",
    summary:
      "`@dataclass` writes `__init__`, `__repr__` and `__eq__` for you from the fields you list. " +
      "Mutable defaults like lists need `field(default_factory=...)`, so each object gets its own.",
    blocks: [
      {
        code: "from dataclasses import dataclass, field  # field tweaks a single field",
        explain: "`dataclass` is the decorator; `field` customises a single field.",
      },
      {
        code: "@dataclass  # writes __init__, __repr__, __eq__\nclass Order:  # a normal class underneath\n    customer: str  # required: no default",
        explain:
          "Each annotated class attribute becomes a field. `customer` has no default, so it is required: `Order()` without it raises `TypeError`.",
      },
      {
        code: "    items: list[str] = field(default_factory=list)  # a new list per order\n    paid: bool = False  # optional, defaults to False",
        explain:
          "`default_factory=list` calls `list()` for every new `Order`. `paid` has a plain default, which is fine for immutable values like `False`.",
      },
      {
        code: 'a = Order("ada", ["tea"])  # fields in the order declared\nb = Order("ada", ["tea"])  # same data, a different object\nprint(a == b)  # compares fields, not identity\nprint(a)  # Order(customer=\'ada\', ...)',
        explain:
          "The generated `__eq__` compares field by field, so two separate objects with the same data are equal. The generated `__repr__` prints `Order(customer='ada', items=['tea'], paid=False)`.",
      },
    ],
    quiz: {
      question: "Why field(default_factory=list) instead of items: list[str] = []?",
      options: [
        "So every Order gets its own new list",
        "A list can't have a type hint otherwise",
        "It makes items a required field",
        "It keeps the list sorted",
      ],
      answer: 0,
      why: "A plain [] default would be one list shared by every Order, so adding to one would change them all. dataclass refuses it with a ValueError; default_factory makes a fresh list each time.",
    },
  },
  {
    id: "ex-python-context-managers",
    title: "Clean up with a with-block",
    language: "Python",
    concept: "Context managers",
    summary:
      "A `with` block runs setup code before its body and cleanup code after it, even if the body fails. " +
      "`@contextmanager` lets you write one as a generator: code before `yield` is the setup, code after it is the cleanup.",
    blocks: [
      {
        code: "import time  # perf_counter for timing\nfrom contextlib import contextmanager  # generator to with-block",
        explain: "`time.perf_counter()` is the clock for measuring short durations. `contextmanager` turns a generator into something `with` can use.",
      },
      {
        code: "@contextmanager  # makes timer() usable in with\ndef timer(label):  # label names what is timed\n    start = time.perf_counter()  # runs when the with starts\n    try:  # cleanup runs even on errors\n        yield  # the with-block body runs here",
        explain:
          "Everything before `yield` runs when the `with` starts. At `yield`, control goes to the body of the `with` block. `try` is there so the cleanup still runs if the body fails.",
      },
      {
        code: '    finally:  # body ended, or it raised\n        took = time.perf_counter() - start  # runs on the way out\n        print(f"{label}: {took:.2f}s")  # e.g. sleep: 0.10s',
        explain:
          "`finally` runs when the body ends, normally or with an error. `:.2f` formats the number with two decimals.",
      },
      {
        code: 'with timer("sleep"):  # setup runs, then the body\n    time.sleep(0.1)  # the body being timed',
        explain: "The body sleeps for a tenth of a second. When it ends, the timer prints something like `sleep: 0.10s`.",
      },
    ],
    quiz: {
      question: "If the body of the with-block raises an error, what happens?",
      options: [
        "The time is printed, then the error carries on",
        "Nothing is printed and the error carries on",
        "The error is swallowed and nothing is printed",
        "The time is printed and the error is swallowed",
      ],
      answer: 0,
      why: "The error is re-raised inside the generator at yield. finally runs, so the time is printed, and since nothing catches the error it keeps going up to the caller.",
    },
  },
  {
    id: "ex-go-goroutines-waitgroup",
    title: "Fan out work with goroutines and a WaitGroup",
    language: "Go",
    concept: "Goroutines & channels",
    summary:
      "Start one goroutine per item, let each send its result into a channel, wait for all of them with a sync.WaitGroup, " +
      "then close the channel and read every result. Goroutines finish in any order, so collect results in a way where order does not matter.",
    blocks: [
      {
        code: "func main() {\n\tnums := []int{1, 2, 3, 4} // work to fan out\n\tresults := make(chan int, len(nums)) // buffered: sends never block\n\tvar wg sync.WaitGroup // counts running goroutines",
        explain:
          "Setup. The channel is buffered with room for every result, so no goroutine blocks on send. The `WaitGroup` counts goroutines still running.",
      },
      {
        code: "\tfor _, n := range nums { // a new n each loop (Go 1.22+)\n\t\twg.Add(1) // one more to wait for\n\t\tgo func() { // runs at the same time\n\t\t\tdefer wg.Done() // runs when this func returns\n\t\t\tresults <- n * n // send the square\n\t\t}()\n\t}",
        explain:
          "Fan out. `wg.Add(1)` before each goroutine starts. `defer wg.Done()` runs when the goroutine returns, even on panic. Since Go 1.22 each loop iteration has its own `n`, so the closure is safe.",
      },
      {
        code: "\twg.Wait() // block until every Done\n\tclose(results) // no more sends; ends the range",
        explain:
          "`Wait` blocks until the counter hits zero. Then close the channel: it tells the reader no more values are coming. Without `close`, the range below would block forever (deadlock).",
      },
      {
        code: "\tsum := 0 // total of the squares\n\tfor sq := range results { // reads until closed\n\t\tsum += sq\n\t}\n\tfmt.Println(sum) // 1 + 4 + 9 + 16 = 30\n}",
        explain:
          "Fan in. `range` over a channel reads until it is closed and empty. Addition does not care about order, so the result is the same every run.",
      },
    ],
    quiz: {
      question: "What does this program print?",
      options: ["30", "10", "It varies between runs", "fatal error: all goroutines are asleep - deadlock!"],
      answer: 0,
      why: "1 + 4 + 9 + 16 = 30. The squares arrive in a random order, but the sum is the same. The deadlock would only happen if close(results) were missing.",
    },
  },
  {
    id: "ex-go-interfaces",
    title: "Different shapes, one interface",
    language: "Go",
    concept: "Structs & interfaces",
    summary:
      "An interface lists methods. Any type that has those methods satisfies it automatically: there is no `implements` keyword. " +
      "That lets one loop treat a rectangle and a square the same way.",
    blocks: [
      {
        code: "type Shape interface { // anything with Area()\n\tArea() float64 // the one required method\n}",
        explain:
          "The contract: anything with an `Area() float64` method is a `Shape`. Interfaces in Go are usually small, often one method.",
      },
      {
        code: "type Rect struct { // a rectangle\n\tW, H float64 // width and height\n}\n\nfunc (r Rect) Area() float64 { // now Rect is a Shape\n\treturn r.W * r.H\n}",
        explain:
          "A struct with two fields of the same type, declared on one line. `(r Rect)` is the receiver: it makes `Area` a method of `Rect`. Now `Rect` is a `Shape`.",
      },
      {
        code: "type Square struct { // another shape\n\tS float64 // side length\n}\n\nfunc (s Square) Area() float64 { // no \"implements\" keyword needed\n\treturn s.S * s.S\n}",
        explain: "A second type with its own `Area`. It knows nothing about `Rect`, but it is also a `Shape`.",
      },
      {
        code: "func main() {\n\tshapes := []Shape{Rect{W: 2, H: 3}, Square{S: 4}} // two types, one slice\n\ttotal := 0.0 // float64, not int\n\tfor _, s := range shapes {\n\t\ttotal += s.Area() // calls Rect's or Square's Area\n\t}\n\tfmt.Println(total) // 6 + 16 = 22\n}",
        explain:
          "A slice of the interface type holds both. `s.Area()` calls the right method for each value. `0.0` makes `total` a `float64`.",
      },
    ],
    quiz: {
      question: "What does this program print?",
      options: ["22", "22.0", "[6 16]", "compile error: Square does not implement Shape"],
      answer: 0,
      why: "2 x 3 + 4 x 4 = 22. fmt.Println prints a float64 with no fractional part as 22, not 22.0.",
    },
  },
  {
    id: "ex-go-errors",
    title: "Wrap an error, then check what it is",
    language: "Go",
    concept: "Error handling",
    summary:
      "Go returns errors as values. `fmt.Errorf` with `%w` adds context while keeping the original error inside, " +
      "and `errors.Is` looks through that wrapping to find it.",
    blocks: [
      {
        code: 'var ErrNotFound = errors.New("not found") // one shared error value',
        explain:
          "A sentinel error: one shared value callers can compare against. By convention its name starts with `Err`.",
      },
      {
        code: 'func find(users map[string]int, name string) (int, error) { // a result and an error\n\tage, ok := users[name] // ok is false if the name is missing\n\tif !ok {\n\t\t// add context, keep the original error inside\n\t\treturn 0, fmt.Errorf("find %q: %w", name, ErrNotFound)\n\t}\n\treturn age, nil // nil error means success\n}',
        explain:
          "Two return values: the result and an error. The \"comma ok\" lookup tells a missing key apart from a zero value. `%q` quotes the name; `%w` wraps `ErrNotFound` so it can still be detected.",
      },
      {
        code: 'func main() {\n\tusers := map[string]int{"ada": 36} // only ada is known\n\t_, err := find(users, "tim") // tim is not in the map\n\tif errors.Is(err, ErrNotFound) { // looks inside the wrapping\n\t\tfmt.Println("missing:", err) // prints the whole wrapped text\n\t}\n}',
        explain:
          "`_` discards the age. `errors.Is` unwraps the error chain, so it matches even though `err` is a new, wrapped error. Plain `err == ErrNotFound` would be false here.",
      },
    ],
    quiz: {
      question: "What does this program print?",
      options: [
        'missing: find "tim": not found',
        "missing: not found",
        "Nothing: err == ErrNotFound is false",
        'missing: find tim: not found',
      ],
      answer: 0,
      why: "Printing err shows the whole wrapped message, and %q puts quotes around tim. errors.Is (unlike ==) sees ErrNotFound inside the wrap, so the line is printed.",
    },
  },
  {
    id: "ex-go-maps-word-count",
    title: "Count words, print them in order",
    language: "Go",
    concept: "Maps & sorting",
    summary:
      "Maps are perfect for counting. But Go deliberately randomises map iteration order, " +
      "so to print results the same way every time, collect the keys and sort them first.",
    blocks: [
      {
        code: 'func main() {\n\twords := strings.Fields("go is fun and go is fast") // split on whitespace\n\tcounts := map[string]int{} // empty, ready to write',
        explain:
          "`strings.Fields` splits on any whitespace. `map[string]int{}` creates an empty, ready-to-use map. A nil map (`var counts map[string]int`) would panic on write.",
      },
      {
        code: "\tfor _, w := range words { // _ skips the index\n\t\tcounts[w]++ // a missing key reads as 0\n\t}",
        explain: "A missing key reads as the zero value `0`, so `counts[w]++` works without checking first.",
      },
      {
        code: "\tkeys := make([]string, 0, len(counts)) // room for every key\n\tfor k := range counts { // keys only, random order\n\t\tkeys = append(keys, k) // collect each key\n\t}\n\tsort.Strings(keys) // alphabetical now",
        explain:
          "`make` with length 0 and capacity `len(counts)` avoids re-allocating while appending. Ranging over a map with one variable gives just the keys, in random order, so sort them.",
      },
      {
        code: "\tfor _, k := range keys { // in sorted order\n\t\tfmt.Println(k, counts[k]) // first line: and 1\n\t}\n}",
        explain: "Walk the sorted keys and look each count up. Same output on every run.",
      },
    ],
    quiz: {
      question: "What is the first line printed?",
      options: ["and 1", "go 2", "go 1", "It changes between runs"],
      answer: 0,
      why: "The keys are sorted alphabetically: and, fast, fun, go, is. Without the sort, the order really would change between runs.",
    },
  },
  {
    id: "ex-go-select-timeout",
    title: "Give up on slow work with select",
    language: "Go",
    concept: "Select & timeouts",
    summary:
      "`select` waits on several channel operations and runs whichever is ready first. " +
      "Pairing a result channel with `time.After` is the classic way to add a timeout.",
    blocks: [
      {
        code: "func main() {\n\tresult := make(chan string, 1) // buffered: the send never blocks",
        explain:
          "Buffered with room for 1. If we time out, nobody reads the result, and an unbuffered send would block that goroutine forever (a leak). The buffer lets it finish.",
      },
      {
        code: '\tgo func() { // slow work in the background\n\t\ttime.Sleep(50 * time.Millisecond) // pretend to work\n\t\tresult <- "done" // lands in the buffer\n\t}()',
        explain: "Simulated slow work: 50 ms, then send the result. `time.Millisecond` is a `Duration`, so the multiplication is typed.",
      },
      {
        code: '\tselect { // waits for whichever comes first\n\tcase r := <-result: // the work finished\n\t\tfmt.Println(r)\n\tcase <-time.After(10 * time.Millisecond): // the deadline passed\n\t\tfmt.Println("timeout") // wins: 10ms is before 50ms\n\t}\n}',
        explain:
          "Two cases race. `time.After` returns a channel that receives once after 10 ms. Whichever channel is ready first wins; the other case is skipped.",
      },
    ],
    quiz: {
      question: "What does this program print?",
      options: ["timeout", "done", "done, then timeout", "fatal error: all goroutines are asleep - deadlock!"],
      answer: 0,
      why: "The 10 ms timer fires before the 50 ms work finishes, so the timeout case runs. main then returns and the program exits without waiting for the goroutine.",
    },
  },
  {
    id: "ex-go-generics-map",
    title: "Write Map once for every type",
    language: "Go",
    concept: "Generics",
    summary:
      "Type parameters (Go 1.18+) let one function work on many types. " +
      "`Map` turns a slice of `T` into a slice of `U` by applying a function to each item.",
    blocks: [
      {
        code: "func Map[T, U any](items []T, f func(T) U) []U { // T in, U out\n\tout := make([]U, 0, len(items)) // room for every item",
        explain:
          "`[T, U any]` declares two type parameters; `any` means no constraints. The result is pre-sized with capacity `len(items)`.",
      },
      {
        code: "\tfor _, it := range items {\n\t\tout = append(out, f(it)) // transform each item\n\t}\n\treturn out\n}",
        explain: "Apply `f` to each item and collect the results in order.",
      },
      {
        code: 'func main() {\n\tlengths := Map([]string{"go", "rust", "c"}, func(s string) int { // T=string, U=int\n\t\treturn len(s)\n\t})\n\tfmt.Println(lengths) // [2 4 1]\n}',
        explain:
          "No type arguments needed: Go infers `T = string` from the slice and `U = int` from the function. The anonymous function is passed inline.",
      },
    ],
    quiz: {
      question: "What does this program print?",
      options: ["[2 4 1]", "[go rust c]", "[2, 4, 1]", "compile error: cannot infer U"],
      answer: 0,
      why: "Each string is mapped to its length. fmt.Println prints slices with spaces and no commas: [2 4 1].",
    },
  },
];
