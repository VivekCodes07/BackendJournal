# Node.js File System (`fs`)
## Callbacks, Promises, async/await, and Execution Flow

> **Lesson goal:** Understand how Node.js performs file operations, how asynchronous results reach your code, and what happens to a JavaScript function while an operation is pending.

This chapter follows one small file-handling task and implements it with callbacks, Promises, and `async/await`. The goal is to understand the execution model behind the syntax, not memorise a collection of `fs` methods.

## Learning path

1. Why file operations are asynchronous
2. The `fs` APIs and how to read their code
3. Synchronous vs asynchronous operations
4. The task used throughout the lesson
5. Callbacks and error-first callbacks
6. Promises and Promise chaining
7. `async` and `await`
8. Call stack, I/O, event loop, and Promise jobs
9. Sequential vs concurrent operations
10. Error handling and practice

---

# 1. Why Do File Operations Take Time?

Consider two statements:

```js
const message = "Hello";
const data = readAFileFromStorage();
```

The first statement creates a JavaScript string. The second represents work outside ordinary JavaScript execution: Node.js has to request data from the file system, and that request may take time.

If JavaScript waited synchronously for every file operation, it could not run other JavaScript work on that thread until the operation finished. That would be especially harmful in a server, where one blocked event-loop thread can delay other requests.

With an asynchronous API, Node.js starts or delegates the I/O work and allows JavaScript to continue. Your code handles the result later, when the operation completes.

```text
JavaScript starts a file read
            |
            v
     File-system work begins
            |
      +-----+------------------+
      |                        |
      v                        v
JavaScript can run         File read continues
other available work       outside JS execution
                               |
                               v
                         Operation completes
                               |
                               v
                       Result/error is handled
```

**Key distinction:** Starting an operation and receiving its result are two different moments. Asynchronous does not mean the file is read instantly; it means JavaScript does not have to block while waiting for it.

---

# 2. The `fs` Module and How to Read Its Code

Node.js includes a built-in File System module. It provides functions for reading, writing, updating, and deleting files and directories.

There are two common asynchronous APIs:

```js
// Callback-based API
import fs from "node:fs";

// Promise-based API
import * as fs from "node:fs/promises";
```

Use one import style per example or file; the two snippets above are alternatives, not imports to paste together with the same variable name.

## 2.1 What are `fs`, `readFile`, and `()`?

Take this line:

```js
fs.readFile("user.txt", "utf8", (err, data) => {
    console.log(data);
});
```

Read it from left to right:

| Part | Meaning |
|---|---|
| `fs` | The local variable referring to the imported module object (for `node:fs`) or module namespace object (for `node:fs/promises`). |
| `.readFile` | A property on `fs` that refers to the `readFile` function. |
| `fs.readFile(...)` | A method-style function call: the function is called using the `fs` object. |
| `"user.txt"` | The first argument: the file path. |
| `"utf8"` | The second argument: the encoding. |
| `(err, data) => { ... }` | An arrow-function expression passed as the callback argument. |
| `err`, `data` | Parameters. The API supplies their values when it calls the callback. |
| `console.log(data)` | A call to the `log` method on the `console` object. |

A **function** is a piece of reusable behaviour. A **function call** executes it. A **parameter** is a named input in a function definition; an **argument** is the value supplied when calling it. An **object** groups properties, and a property can refer to a function. Calling that function through an object is commonly described as calling a method.

For example, in `fs.readFile("user.txt", "utf8", callback)`, the strings and callback are arguments. Inside the callback, `err` and `data` are parameters.

## 2.2 The difference between the two imports

- `node:fs` provides callback-based methods such as `readFile()`. Its asynchronous file methods deliver their result to a callback.
- `node:fs/promises` provides Promise-based methods. Its `readFile()` returns a Promise representing the future result.

The second import uses `import * as fs`, which collects the module's named exports into a namespace object. In both examples, `fs` is the name chosen in your code; it is not a special JavaScript keyword.

## 2.3 What does `"utf8"` do?

A file stores bytes. When you read it without an encoding, `readFile()` returns a `Buffer`. A `Buffer` represents raw bytes. Passing `"utf8"` tells Node.js to decode those bytes into a JavaScript string.

```js
const text = await fs.readFile("user.txt", "utf8"); // string
const bytes = await fs.readFile("user.txt");         // Buffer
```

For ordinary text files, `"utf8"` is usually appropriate.

---

# 3. Synchronous vs Asynchronous File Operations

The `node:fs` API offers both synchronous and asynchronous methods.

```js
import fs from "node:fs";

const data = fs.readFileSync("user.txt", "utf8");
console.log(data);
```

`readFileSync()` does not return until the read succeeds or fails. While it waits, the JavaScript thread is blocked from doing other JavaScript work.

Compare it with the callback-based asynchronous method:

```js
fs.readFile("user.txt", "utf8", (err, data) => {
    if (err) {
        console.error(err);
        return;
    }

    console.log(data);
});

console.log("This can run before the callback.");
```

A typical output is:

```text
This can run before the callback.
Vivek
```

The callback runs after the read completes. The precise completion time is not guaranteed.

**When to use which:** Synchronous methods can be reasonable in short scripts or controlled startup code where blocking is acceptable. For normal server request handling, prefer asynchronous operations so one file read does not block the JavaScript thread.

---

# 4. The Task We Will Implement

Assume `user.txt` contains the following text:

```text
Vivek
```

Our program must:

1. Read the username from `user.txt`.
2. Create the message `Hello Vivek`.
3. Write the message into `greeting.txt`.
4. Read `greeting.txt`.
5. Print its contents.

```text
user.txt
   |
   v
Read username
   |
   v
Create greeting
   |
   v
Write greeting.txt
   |
   v
Read greeting.txt
   |
   v
Print the result
```

These steps have dependencies. We cannot create the greeting until the username is available, and we should not read `greeting.txt` until the write has completed. Keep these dependencies in mind when comparing the three approaches.

---

# 5. Callback Approach

A **callback** is a function passed to another function so that it can be called later. With callback-based `fs` methods, we provide Node.js with a function to run when the operation finishes.

## 5.1 Read one file

```js
import fs from "node:fs";

fs.readFile("user.txt", "utf8", (err, username) => {
    if (err) {
        console.error(err);
        return;
    }

    console.log(username);
});
```

The important part is the callback:

```js
(err, username) => {
    // Runs after the read completes
}
```

The callback is a function value passed to `readFile()`. Node.js calls it later and supplies the result through its parameters.

## 5.2 The error-first callback pattern

Many Node.js callback APIs use this convention:

```js
(err, data) => {
    if (err) {
        // Handle failure
        return;
    }

    // Use data after success
}
```

- `err` is an error object when the operation fails; otherwise it is `null`.
- `data` contains the successful result.
- `return` exits this callback when an error is present, so the success path does not continue with invalid data.

For `writeFile()`, there is no file content to return, so its callback normally receives only the error argument:

```js
fs.writeFile("greeting.txt", "Hello Vivek", (err) => {
    if (err) {
        console.error(err);
        return;
    }

    console.log("Write completed");
});
```

## 5.3 Complete task using callbacks

```js
import fs from "node:fs";

fs.readFile("user.txt", "utf8", (err, username) => {
    if (err) {
        console.error(err);
        return;
    }

    const message = `Hello ${username.trim()}`;

    fs.writeFile("greeting.txt", message, (err) => {
        if (err) {
            console.error(err);
            return;
        }

        fs.readFile("greeting.txt", "utf8", (err, data) => {
            if (err) {
                console.error(err);
                return;
            }

            console.log(data);
        });
    });
});
```

Notice where each operation is started:

- The first read starts immediately.
- The write starts only inside the successful read callback, because it needs the username.
- The final read starts only inside the successful write callback, because it needs the write to be finished first.

This creates nested callbacks:

```text
readFile()
  └── writeFile()
        └── readFile()
```

As more dependent steps are added, the nesting can become difficult to scan and maintain. This is often called **callback hell**. Callbacks themselves are not bad; deeply nested asynchronous control flow is the problem.

**What to take from this section:** A callback-based API gives the result to a function that you provide. The order of dependent work is controlled by starting the next operation inside the previous operation's callback.

---

# 6. Promises

A **Promise** is a JavaScript object that represents the eventual success or failure of an operation.

With the Promise-based file-system API, you do not pass a callback to `readFile()`. Instead, the method returns a Promise.

```js
import * as fs from "node:fs/promises";

const result = fs.readFile("user.txt", "utf8");
console.log(result); // A Promise, not the file contents
```

The read has been started, but `result` is not the username. It is an object representing the future outcome.

## 6.1 The three states

```text
             PENDING
                |
          Promise settles
                |
          +-----+-----+
          |           |
          v           v
      FULFILLED    REJECTED
       succeeded    failed
```

1. **Pending:** The operation's outcome is not available yet.
2. **Fulfilled:** The operation succeeded; the Promise has a fulfillment value.
3. **Rejected:** The operation failed; the Promise has a rejection reason.

A Promise settles once. It cannot move from fulfilled to rejected, or from rejected to fulfilled.

## 6.2 Consume a Promise with `.then()` and `.catch()`

```js
fs.readFile("user.txt", "utf8")
    .then((username) => {
        console.log(username);
    })
    .catch((err) => {
        console.error(err);
    });
```

Here is what is new compared with callbacks:

- `readFile()` returns a Promise object.
- `.then()` registers a function to run when that Promise is fulfilled.
- The `username` parameter receives the fulfillment value.
- `.catch()` registers a function to handle a rejection from the Promise chain before it.

`.then()` does not execute the handler immediately as part of the current synchronous statement. The handler is scheduled to run when the Promise's outcome is available.

## 6.3 Why does `.then()` return another Promise?

This is the feature that makes chaining possible:

```js
const firstPromise = fs.readFile("user.txt", "utf8");

const nextPromise = firstPromise.then((username) => {
    return username.toUpperCase();
});
```

`firstPromise` represents the file read. Calling `.then()` creates and returns `nextPromise`, which represents the result of running the handler.

If the handler returns:

- A normal value, the new Promise fulfills with that value.
- Another Promise, the new Promise adopts that Promise's eventual outcome.
- Nothing explicitly (`undefined`), the new Promise fulfills with `undefined` if the handler completes normally.
- An exception, the new Promise is rejected with that error.

The `return` inside the handler is important because it determines the value passed along to the next step in the chain.

## 6.4 Creating a Promise vs consuming one

Most of the time, you will consume Promises returned by APIs such as `fs.readFile()`. You should still understand how a Promise can be created.

```js
const myPromise = new Promise((resolve, reject) => {
    const operationSucceeded = true;

    if (operationSucceeded) {
        resolve("Hello");
    } else {
        reject(new Error("Something went wrong"));
    }
});
```

`new Promise(...)` creates a Promise object. The executor function `(resolve, reject) => { ... }` is called immediately by the Promise constructor. The constructor supplies the two functions:

- Call `resolve(value)` to fulfill the Promise.
- Call `reject(reason)` to reject the Promise.

Then another part of the program can consume it:

```js
myPromise
    .then((value) => console.log(value))
    .catch((err) => console.error(err));
```

The distinction is about responsibility: **the creator settles the Promise; the consumer handles its outcome.** The `node:fs/promises` methods already create and manage their Promises, so you do not need to wrap them in `new Promise()`.

---

# 7. Promise Chaining — Keeping Dependent Work in Order

Now implement the original task with Promises:

```js
import * as fs from "node:fs/promises";

fs.readFile("user.txt", "utf8")
    .then((username) => {
        const message = `Hello ${username.trim()}`;
        return fs.writeFile("greeting.txt", message);
    })
    .then(() => {
        return fs.readFile("greeting.txt", "utf8");
    })
    .then((data) => {
        console.log(data);
    })
    .catch((err) => {
        console.error(err);
    });
```

The chain represents this dependency:

```text
Read user.txt
     |
     v
Create message and start write
     |
     v
Wait for write Promise
     |
     v
Read greeting.txt
     |
     v
Print data
```

## Why must we return the Promise?

In this handler:

```js
.then((username) => {
    const message = `Hello ${username.trim()}`;
    return fs.writeFile("greeting.txt", message);
})
```

Returning the write Promise connects it to the chain. The next `.then()` waits for that Promise to settle before running.

Without the `return`:

```js
.then((username) => {
    const message = `Hello ${username.trim()}`;
    fs.writeFile("greeting.txt", message); // Not returned
})
.then(() => {
    console.log("Next step");
});
```

The first handler returns `undefined`. The chain therefore has no connection to the file write and can continue before the write finishes.

**Rule:** When a later step depends on an asynchronous operation, return that operation's Promise from the `.then()` handler.

---

# 8. `async` and `await`

Promise chains are useful, but a long chain can be harder to read than a sequence of steps. `async` and `await` provide syntax for working with Promises in a more sequential style.

They do not replace Promises. They are built on top of them.

## 8.1 What does `async` do?

```js
async function sayHello() {
    return "Hello";
}

const result = sayHello();
console.log(result); // A Promise
```

An `async` function always returns a Promise. If you return a normal value, that Promise fulfills with the value. If the function throws an error, its returned Promise rejects.

## 8.2 What does `await` do?

```js
const username = await fs.readFile("user.txt", "utf8");
```

The expression on the right returns a Promise. `await` suspends the current async function until that Promise settles:

- If it fulfills, the `await` expression evaluates to the fulfillment value.
- If it rejects, the rejection is thrown at the `await` expression, where a surrounding `try/catch` can handle it.

The variable `username` therefore receives the file content, not the Promise object.

## 8.3 Complete task using `async/await`

```js
import * as fs from "node:fs/promises";

async function createGreeting() {
    try {
        const username = await fs.readFile("user.txt", "utf8");
        const message = `Hello ${username.trim()}`;

        await fs.writeFile("greeting.txt", message);

        const data = await fs.readFile("greeting.txt", "utf8");
        console.log(data);
    } catch (err) {
        console.error(err);
    }
}

createGreeting();
```

Read the function in order:

1. Read the username and wait for the read Promise.
2. Build the greeting from the resulting string.
3. Start the write and wait for its Promise.
4. Read the completed file and wait for that Promise.
5. Print the contents.

The `try/catch` handles failures from any of the awaited operations inside the `try` block. The function looks sequential, but the underlying file operations are still asynchronous.

A useful distinction:

```js
async function createGreeting() { // Function declaration
    // Function body
}

createGreeting(); // Function call: starts the function
```

Declaring a function defines its behaviour. Calling it starts its execution.

---

# 9. What Happens During `await`? — Execution and Memory Model

To understand asynchronous code, keep four concepts separate.

## 9.1 Call stack

The **call stack** tracks JavaScript functions that are currently executing. When a function is called, its execution frame is added to the stack. When it returns, that frame is removed.

Synchronous JavaScript on a given thread runs one piece at a time. The runtime does not interrupt a normal JavaScript function halfway through its synchronous statements to run another callback.

## 9.2 File-system work

When you call an asynchronous file-system method, Node.js hands the work to its runtime and operating-system facilities. Many file-system operations use libuv's thread pool. The file operation is not a JavaScript function sitting on the call stack while the storage device responds.

This does **not** mean every asynchronous operation gets its own JavaScript thread. JavaScript execution and the underlying I/O work are different things.

## 9.3 Event loop

The **event loop** coordinates when callbacks and other eligible work can run after the current JavaScript execution has finished. It does not interrupt currently running synchronous JavaScript.

## 9.4 Promise jobs (microtasks)

Promise handlers registered with `.then()` and the continuation after an `await` are scheduled as Promise jobs, commonly called **microtasks**. They do not run in the middle of the current synchronous call stack.

## 9.5 Trace a single `await`

Consider:

```js
const username = await fs.readFile("user.txt", "utf8");
console.log(username);
```

The high-level sequence is:

1. JavaScript calls `fs.readFile()`.
2. Node.js starts the asynchronous read and returns a Promise.
3. The function reaches `await` and suspends at that point.
4. The current synchronous JavaScript work can continue elsewhere; the rest of this async function has not run yet.
5. The file read completes and the Promise fulfills with the text, or rejects with an error.
6. The async function's continuation becomes eligible to run as Promise work.
7. The function resumes. `username` receives the text, or the rejection is thrown at the `await` expression.
8. The next statement executes.

```text
Call fs.readFile()
        |
        v
Promise is returned
        |
        v
Reach await and suspend this function
        |
   +----+--------------------+
   |                         |
   v                         v
Other JS can run        File read continues
                             |
                             v
                       Promise settles
                             |
                             v
                    Schedule continuation
                             |
                             v
                    Resume async function
                             |
                             v
                    Continue after await
```

This is a mental model of the flow. The exact internal route used for I/O depends on the operation and platform.

## 9.6 See that `await` does not block the whole application

```js
import * as fs from "node:fs/promises";

async function readUser() {
    console.log("1. Function started");

    const username = await fs.readFile("user.txt", "utf8");

    console.log("3. Username:", username);
}

readUser();
console.log("2. Outside function");
```

The likely output order is:

```text
1. Function started
2. Outside function
3. Username: Vivek
```

Why does this happen?

- `readUser()` starts immediately and prints the first message.
- It starts the file read, then suspends at `await`.
- Control returns to the caller, so the outside `console.log()` can run.
- After the read completes, the function resumes and prints the username.

**The important mental model:** `await` suspends the current async function. It does not freeze the entire Node.js process.

---

# 10. Sequential vs Concurrent Operations

`await` is often used sequentially, but not every operation needs to wait for the previous one.

## 10.1 Sequential: when one step depends on another

```js
const username = await fs.readFile("user.txt", "utf8");
const message = `Hello ${username.trim()}`;
await fs.writeFile("greeting.txt", message);
```

The write needs the username, so the read must finish first.

## 10.2 Concurrent: when operations are independent

Suppose you need two unrelated files. The second read does not need the result of the first.

Sequential version:

```js
const profile = await fs.readFile("profile.txt", "utf8");
const settings = await fs.readFile("settings.txt", "utf8");
```

The second read is not started until the first has completed.

Concurrent version:

```js
const [profile, settings] = await Promise.all([
    fs.readFile("profile.txt", "utf8"),
    fs.readFile("settings.txt", "utf8")
]);
```

Both reads are started before the program waits for the combined result.

- `Promise.all()` receives an array of Promises.
- It returns a Promise that fulfills when all of them fulfill.
- The resulting array contains their values in the same order as the input Promises.
- If one input Promise rejects, the Promise returned by `Promise.all()` rejects. The other operations are not automatically cancelled.
- `[profile, settings]` uses array destructuring to assign the two results to variables.

```text
             Promise.all()
                  |
          +-------+-------+
          |               |
          v               v
   Read profile.txt  Read settings.txt
          |               |
          +-------+-------+
                  |
                  v
           Combined result
```

Choose based on dependency:

- Use sequential `await` when a later step needs an earlier result.
- Use `Promise.all()` when operations are independent and can safely run concurrently.
- Avoid concurrent operations when they might conflict by changing the same resource.

---

# 11. Error Handling

File operations can fail because a file is missing, a path is invalid, permission is denied, or the storage operation encounters a problem. Handle errors using the style of API you are using.

### Callback API

```js
import fs from "node:fs";

fs.readFile("missing.txt", "utf8", (err, data) => {
    if (err) {
        console.error("Could not read file:", err.message);
        return;
    }

    console.log(data);
});
```

### Promise API

```js
import * as fs from "node:fs/promises";

fs.readFile("missing.txt", "utf8")
    .then((data) => console.log(data))
    .catch((err) => console.error("Could not read file:", err.message));
```

### `async/await`

```js
import * as fs from "node:fs/promises";

async function readUser() {
    try {
        const data = await fs.readFile("missing.txt", "utf8");
        console.log(data);
    } catch (err) {
        console.error("Could not read file:", err.message);
    }
}

readUser();
```

When an awaited Promise rejects, JavaScript throws the rejection reason at the `await` expression. This is why an ordinary `try/catch` can handle it.

Handle an error where you can make a meaningful decision. Do not catch an error only to hide it or pretend that the operation succeeded. For example, if a required configuration file cannot be read during application startup, continuing with missing configuration may be more dangerous than failing clearly.

---

# 12. Which Approach Should You Use?

| Approach | How the result is received | Error handling | Main idea |
|---|---|---|---|
| Callback | Callback parameters | Check `err` | Pass a function to be called later. |
| Promise | `.then()` handler | `.catch()` | Work with an object representing a future result. |
| `async/await` | Value after `await` | `try/catch` | Write Promise-based logic in a sequential style. |

These are not three different kinds of file I/O. They are different ways of handling asynchronous results. The callback API uses callbacks; the Promise API returns Promises; `async/await` is syntax for consuming Promises.

For backend development:

- Learn callbacks so you can understand older APIs and libraries.
- Understand Promises because they are the foundation of modern asynchronous JavaScript.
- Use `async/await` for most readable, sequential backend logic.
- Use `Promise.all()` when independent operations can safely run concurrently.

---

# 13. Check Your Understanding

Try answering these without looking back at the explanations.

## Concept questions

1. What is the difference between `node:fs` and `node:fs/promises`?
2. In `fs.readFile("user.txt", "utf8", callback)`, which parts are the object, method, arguments, and callback parameters?
3. Why does the Promise-based `fs.readFile()` not immediately give you the file contents?
4. What are the three states of a Promise?
5. What is the difference between creating a Promise and consuming one?
6. Why does `.then()` return a new Promise?
7. Why should you return a Promise from a `.then()` handler when the next step depends on it?
8. What does an `async` function return?
9. What happens when an awaited Promise rejects?
10. What happens to an async function when it reaches `await`?
11. When is `Promise.all()` suitable?

## Predict the output

Assume `user.txt` can be read successfully:

```js
import * as fs from "node:fs/promises";

async function demo() {
    console.log("A");

    const data = await fs.readFile("user.txt", "utf8");

    console.log("B");
}

demo();
console.log("C");
```

Write the likely output order and explain why.

## Coding practice

1. Read `name.txt` and print its contents using the callback API.
2. Read `name.txt` and print its contents using the Promise API.
3. Read `name.txt` using `async/await` and `try/catch`.
4. Read `first.txt` and `second.txt` concurrently using `Promise.all()`.
5. Create `readTextFile(path)` using `async/await`, and return the file content from the function.

## Completion check

You have understood the chapter when you can explain, without memorising the wording:

- Why asynchronous I/O is useful in Node.js.
- How the callback and Promise-based `fs` APIs differ.
- How an error-first callback works.
- How a Promise moves from pending to fulfilled or rejected.
- Why returning a Promise matters in a chain.
- What `async` guarantees and what `await` suspends.
- How the call stack, I/O, event loop, and Promise jobs fit together.
- When to use sequential `await` and when to use `Promise.all()`.

## Final takeaway

An asynchronous operation starts now, but its result is handled later. A callback receives that result through its parameters. A Promise represents the operation's eventual outcome. `async/await` lets you write Promise-based code in a clear, step-by-step style.
