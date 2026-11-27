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
        code: "def adult_names(people):",
        explain:
          'A function that takes a list of dicts like `{"name": "ada", "age": 36}` and returns a list of names.',
      },
      {
        code: '    return [p["name"].title() for p in people if p["age"] >= 18]',
        explain:
          'The comprehension. Evaluation order is: loop (`for p in people`), then filter (`if age >= 18`), then the expression at the front (`p["name"].title()`) runs only for items that passed. `.title()` capitalises each word.',
      },
      {
        code: 'print(adult_names([{"name": "ada", "age": 36}, {"name": "tim", "age": 12}]))',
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
    id: "ex-go-goroutines-waitgroup",
    title: "Fan out work with goroutines and a WaitGroup",
    language: "Go",
    concept: "Goroutines & channels",
    summary:
      "Start one goroutine per item, let each send its result into a channel, wait for all of them with a sync.WaitGroup, " +
      "then close the channel and read every result. Goroutines finish in any order, so collect results in a way where order does not matter.",
    blocks: [
      {
        code: "func main() {\n\tnums := []int{1, 2, 3, 4}\n\tresults := make(chan int, len(nums))\n\tvar wg sync.WaitGroup",
        explain:
          "Setup. The channel is buffered with room for every result, so no goroutine blocks on send. The `WaitGroup` counts goroutines still running.",
      },
      {
        code: "\tfor _, n := range nums {\n\t\twg.Add(1)\n\t\tgo func() {\n\t\t\tdefer wg.Done()\n\t\t\tresults <- n * n\n\t\t}()\n\t}",
        explain:
          "Fan out. `wg.Add(1)` before each goroutine starts. `defer wg.Done()` runs when the goroutine returns, even on panic. Since Go 1.22 each loop iteration has its own `n`, so the closure is safe.",
      },
      {
        code: "\twg.Wait()\n\tclose(results)",
        explain:
          "`Wait` blocks until the counter hits zero. Then close the channel: it tells the reader no more values are coming. Without `close`, the range below would block forever (deadlock).",
      },
      {
        code: "\tsum := 0\n\tfor sq := range results {\n\t\tsum += sq\n\t}\n\tfmt.Println(sum)\n}",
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
        code: "type Shape interface {\n\tArea() float64\n}",
        explain:
          "The contract: anything with an `Area() float64` method is a `Shape`. Interfaces in Go are usually small, often one method.",
      },
      {
        code: "type Rect struct {\n\tW, H float64\n}\n\nfunc (r Rect) Area() float64 {\n\treturn r.W * r.H\n}",
        explain:
          "A struct with two fields of the same type, declared on one line. `(r Rect)` is the receiver: it makes `Area` a method of `Rect`. Now `Rect` is a `Shape`.",
      },
      {
        code: "type Square struct {\n\tS float64\n}\n\nfunc (s Square) Area() float64 {\n\treturn s.S * s.S\n}",
        explain: "A second type with its own `Area`. It knows nothing about `Rect`, but it is also a `Shape`.",
      },
      {
        code: "func main() {\n\tshapes := []Shape{Rect{W: 2, H: 3}, Square{S: 4}}\n\ttotal := 0.0\n\tfor _, s := range shapes {\n\t\ttotal += s.Area()\n\t}\n\tfmt.Println(total)\n}",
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
        code: 'func find(users map[string]int, name string) (int, error) {\n\tage, ok := users[name] // ok is false if the name is missing\n\tif !ok {\n\t\t// add context, keep the original error inside\n\t\treturn 0, fmt.Errorf("find %q: %w", name, ErrNotFound)\n\t}\n\treturn age, nil // nil error means success\n}',
        explain:
          "Two return values: the result and an error. The \"comma ok\" lookup tells a missing key apart from a zero value. `%q` quotes the name; `%w` wraps `ErrNotFound` so it can still be detected.",
      },
      {
        code: 'func main() {\n\tusers := map[string]int{"ada": 36}\n\t_, err := find(users, "tim") // tim is not in the map\n\tif errors.Is(err, ErrNotFound) { // looks inside the wrapping\n\t\tfmt.Println("missing:", err)\n\t}\n}',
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
        code: 'func main() {\n\twords := strings.Fields("go is fun and go is fast")\n\tcounts := map[string]int{}',
        explain:
          "`strings.Fields` splits on any whitespace. `map[string]int{}` creates an empty, ready-to-use map. A nil map (`var counts map[string]int`) would panic on write.",
      },
      {
        code: "\tfor _, w := range words {\n\t\tcounts[w]++\n\t}",
        explain: "A missing key reads as the zero value `0`, so `counts[w]++` works without checking first.",
      },
      {
        code: "\tkeys := make([]string, 0, len(counts))\n\tfor k := range counts {\n\t\tkeys = append(keys, k)\n\t}\n\tsort.Strings(keys)",
        explain:
          "`make` with length 0 and capacity `len(counts)` avoids re-allocating while appending. Ranging over a map with one variable gives just the keys, in random order, so sort them.",
      },
      {
        code: "\tfor _, k := range keys {\n\t\tfmt.Println(k, counts[k])\n\t}\n}",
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
        code: "func main() {\n\tresult := make(chan string, 1)",
        explain:
          "Buffered with room for 1. If we time out, nobody reads the result, and an unbuffered send would block that goroutine forever (a leak). The buffer lets it finish.",
      },
      {
        code: '\tgo func() {\n\t\ttime.Sleep(50 * time.Millisecond)\n\t\tresult <- "done"\n\t}()',
        explain: "Simulated slow work: 50 ms, then send the result. `time.Millisecond` is a `Duration`, so the multiplication is typed.",
      },
      {
        code: '\tselect {\n\tcase r := <-result:\n\t\tfmt.Println(r)\n\tcase <-time.After(10 * time.Millisecond):\n\t\tfmt.Println("timeout")\n\t}\n}',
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
        code: "func Map[T, U any](items []T, f func(T) U) []U {\n\tout := make([]U, 0, len(items))",
        explain:
          "`[T, U any]` declares two type parameters; `any` means no constraints. The result is pre-sized with capacity `len(items)`.",
      },
      {
        code: "\tfor _, it := range items {\n\t\tout = append(out, f(it))\n\t}\n\treturn out\n}",
        explain: "Apply `f` to each item and collect the results in order.",
      },
      {
        code: 'func main() {\n\tlengths := Map([]string{"go", "rust", "c"}, func(s string) int {\n\t\treturn len(s)\n\t})\n\tfmt.Println(lengths)\n}',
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
