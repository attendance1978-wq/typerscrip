// hello.tps — Typerscript example

// Variables with type annotations
let name: string = "World"
const pi: number = 3.14159

// Print statement
print("Hello, " + name + "!")
print("Pi is approximately " + toStr(pi))

// Typed function with arrow return type
fn greet(msg: string, times: number) -> void {
  let i: number = 0
  while (i < times) {
    print(msg)
    i = i + 1
  }
}

greet("Typerscript rocks!", 3)

// Function returning a value
fn add(a: number, b: number) -> number {
  return a + b
}

let result: number = add(10, 32)
print("10 + 32 = " + toStr(result))

// Conditionals
fn classify(n: number) -> string {
  if (n < 0) {
    return "negative"
  } else {
    if (n == 0) {
      return "zero"
    } else {
      return "positive"
    }
  }
}

print(classify(-5))
print(classify(0))
print(classify(42))

// Fibonacci with recursion
fn fib(n: number) -> number {
  if (n <= 1) {
    return n
  }
  return fib(n - 1) + fib(n - 2)
}

print("fib(10) = " + toStr(fib(10)))

// Using built-ins
print("sqrt(144) = " + toStr(sqrt(144)))
print("abs(-99) = " + toStr(abs(-99)))
print("max(3, 7) = " + toStr(max(3, 7)))
