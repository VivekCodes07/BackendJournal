# Node.js File System (fs) — From Callbacks to Promises to Async/Await

The Node.js **File System (`fs`) module** allows us to interact with files and directories on our computer.

As a backend developer, we'll frequently use it to:

- Create files
- Read files
- Write and update files
- Delete files
- Create and manage directories

But there's something important about file operations: **they take time.**

Reading a file, for example, may take a few milliseconds or longer, depending on its size and the system.

Node.js handles these operations asynchronously so that the entire application doesn't have to stop while waiting for them.

Let's understand how this works and how we handle the results using **Callbacks, Promises, and async/await.**

---

# 1. Why Are File Operations Asynchronous?

Imagine our Node.js application needs to read a file.

Instead of stopping everything until the file is read, Node.js can start the operation and continue handling other work.

```text
       Node.js
          |
          v
   Start file operation
          |
          v
   Continue other work
          |
          v
   File operation finishes
          |
          v
   Handle the result
```

The important question is:

> **How do we handle the result when the operation finishes?**

This is where Callbacks, Promises, and async/await come in.

# 2. Understanding the fs Module

Before working with files, let's understand what `fs` actually is.

Node.js provides a built-in module called `fs` (File System).

We import it like this:

```js
import fs from "node:fs";
```

Here:

- `node:fs` identifies Node.js's built-in File System module.
- `fs` is the variable holding the imported module object.
- The module object contains methods such as `readFile()`, `writeFile()`, and `unlink()`.

For example:

```js
fs.readFile();
fs.writeFile();
```

We are calling methods provided by the imported `fs` module object.

## Two Ways to Import fs

Node.js provides two commonly used APIs for asynchronous file operations.

**1. Callback-based API**

```js
import fs from "node:fs";
```

Methods accept callbacks to handle results.

**2. Promise-based API**

```js
import * as fs from "node:fs/promises";
```

Methods return Promises that we can consume using `.then()`, `.catch()`, or `await`.

| API | What its methods return |
|---|---|
| `node:fs` callback API | `undefined` for callback-based `readFile()` and `writeFile()` calls |
| `node:fs/promises` | A Promise |

> **Key Takeaway:** Both APIs perform file operations. The difference is how they deliver the result to us.

---

# 3. Our Example Task

We'll use the same example throughout this lesson.

Suppose we have a file called `user.txt`.

**user.txt**

```text
Vivek
```

Our goal is to:

```text
       user.txt
           |
           v
    Read the username
           |
           v
    Create a message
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

The expected output:

```text
Hello Vivek
```

Notice that every operation depends on the previous one.

- We need the username before creating the message.
- We need the message before writing the file.
- We need the file to be written before reading it.

Now let's solve this using three different approaches.

---

# 4. Callback Approach

Callbacks were traditionally used to handle asynchronous operations in Node.js.

A **callback** is simply a function passed to another function so that it can be called later.

Let's implement our task.

```js
import fs from "node:fs";

// Step 1: Read the username
fs.readFile("user.txt", "utf8", (err, username) => {

    if (err) {
        console.log(err);
        return;
    }

    // Step 2: Create the greeting message
    const message = `Hello ${username}`;

    // Step 3: Write the message into a new file
    fs.writeFile("greeting.txt", message, (err) => {

        if (err) {
            console.log(err);
            return;
        }

        // Step 4: Read the newly created file
        fs.readFile("greeting.txt", "utf8", (err, data) => {

            if (err) {
                console.log(err);
                return;
            }

            // Step 5: Print the final result
            console.log(data);
        });
    });
});
```

## Understanding the Execution Flow

Let's follow what happens:

```text
fs.readFile("user.txt")
          |
          v
   Callback executes
          |
          v
    username available
          |
          v
  fs.writeFile("greeting.txt")
          |
          v
    Callback executes
          |
          v
     File created
          |
          v
  fs.readFile("greeting.txt")
          |
          v
    Callback executes
          |
          v
     Print the result
```

Each operation is placed inside the callback of the previous operation.

## The Problem: Callback Hell

Look at the structure:

```text
readFile()
   |
   └── writeFile()
          |
          └── readFile()
                 |
                 └── console.log()
```

As more dependent operations are added, the nesting increases.

This can make code difficult to read, debug, and maintain.

This problem is commonly called **Callback Hell**.

```js
operation1(() => {
    operation2(() => {
        operation3(() => {
            operation4(() => {
                // More operations...
            });
        });
    });
});
```

> **Key Takeaway:** Callbacks work, but deeply nested callbacks can make asynchronous code difficult to manage.

This is one of the reasons Promises became popular.

---

# 5. Promise Approach

A **Promise** represents the eventual result of an asynchronous operation.

Instead of putting the next operation inside a callback, we can attach `.then()` to a Promise.

For file operations, Node.js provides the Promise-based API through `node:fs/promises`.

Let's solve the same task.

```js
import * as fs from "node:fs/promises";

// Step 1: Read the username
fs.readFile("user.txt", "utf8")

    .then((username) => {

        // Step 2: Create the greeting file
        const message = `Hello ${username}`;

        return fs.writeFile("greeting.txt", message);
    })

    .then(() => {

        // Step 3: Read the newly created file
        return fs.readFile("greeting.txt", "utf8");
    })

    .then((data) => {

        // Step 4: Print the final result
        console.log(data);
    })

    .catch((err) => {

        // Handle errors from the Promise chain
        console.log(err);
    });
```

Notice that the code is no longer deeply nested.

## What Does .then() Actually Do?

Consider:

```js
fs.readFile("user.txt", "utf8");
```

Because we imported from `node:fs/promises`, this method returns a Promise.

A Promise has three possible states:

```text
       PENDING
          |
          v
    Operation finishes
          |
       ┌──┴──┐
       v     v
  FULFILLED REJECTED
       |       |
       v       v
   .then()  .catch()
```

- **Pending:** The operation hasn't finished.
- **Fulfilled:** The operation completed successfully.
- **Rejected:** The operation failed.

We use:

- `.then()` to handle successful results.
- `.catch()` to handle errors.

For example:

```js
fs.readFile("user.txt", "utf8")

    .then((data) => {
        console.log(data); // Runs when reading succeeds
    })

    .catch((err) => {
        console.log(err); // Runs if reading fails
    });
```

---

# 6. Creating vs. Consuming a Promise

This is one of the most important distinctions to understand.

There are two different activities:

```text
     PROMISE
        |
   ┌────┴────┐
   v         v
 CREATE   CONSUME
```

## A. Creating a Promise

When we create our own Promise, we are responsible for deciding whether the operation succeeds or fails.

```js
const myPromise = new Promise((resolve, reject) => {

    // Operation succeeded
    resolve("Hello");

    // If something goes wrong, we could use:
    // reject(new Error("Something went wrong"));
});
```

Here, we created the Promise ourselves.

Therefore, we use:

**`resolve()`**

- Marks the Promise as fulfilled.
- Passes the successful result.

**`reject()`**

- Marks the Promise as rejected.
- Passes the error.

The flow:

```text
    new Promise()
          |
          v
    Perform operation
          |
       ┌──┴──┐
       v     v
   resolve  reject
       |     |
       v     v
  Fulfilled Rejected
```

## B. Consuming a Promise

After creating a Promise, we need a way to use its result.

That's called consuming a Promise.

```js
myPromise
    .then((data) => {
        console.log(data);
    })
    .catch((err) => {
        console.log(err);
    });
```

Here, we are consuming the Promise.

We use:

- `.then()` to receive the successful result.
- `.catch()` to handle rejection.
- `await` to receive the result inside an async function.

## Why Don't We Use resolve() With fs.readFile()?

Look at this:

```js
fs.readFile("user.txt", "utf8")
    .then((data) => {
        console.log(data);
    });
```

Where is `resolve()`?

We don't need it because **we didn't create this Promise.**

Node.js already manages the Promise internally.

Conceptually, Node.js does something similar to:

```js
const promise = new Promise((resolve, reject) => {

    // Node.js performs the file operation.

    if (operationSuccessful) {
        resolve(fileData);
    } else {
        reject(error);
    }
});
```

This is a simplified illustration of how Promise handling works internally.

We simply consume the Promise returned by Node.js.

> **Key Takeaway:** The creator of a Promise uses `resolve()` and `reject()`. The consumer uses `.then()`, `.catch()`, or `await`.

---

# 7. Promise Chaining and the Importance of return

Look at this part of our earlier example:

```js
.then((username) => {

    const message = `Hello ${username}`;

    return fs.writeFile("greeting.txt", message);
})
```

Why do we use `return`?

Because `fs.writeFile()` returns a Promise.

We return that Promise so that the next `.then()` waits for the file-writing operation to finish.

```text
       .then()
          |
          v
   Start writeFile()
          |
          v
    Return Promise
          |
          v
   Promise settles
          |
          v
    Next .then()
```

Without returning the Promise, the chain would not wait for that operation to finish.

This is called **Promise Chaining**.

The important rule:

> **Return a Promise when the next step depends on that asynchronous operation finishing.**

---

# 8. async/await — A Cleaner Way to Consume Promises

Promises made asynchronous code easier to manage, but JavaScript provides an even cleaner syntax: **async/await**.

It allows us to write asynchronous code that looks similar to normal sequential code.

Let's solve our original task one more time.

```js
import * as fs from "node:fs/promises";

const createGreeting = async () => {

    try {

        // Step 1: Read the username
        const username = await fs.readFile("user.txt", "utf8");

        // Step 2: Create the greeting message
        const message = `Hello ${username}`;

        // Step 3: Write the message into a new file
        await fs.writeFile("greeting.txt", message);

        // Step 4: Read the newly created file
        const data = await fs.readFile("greeting.txt", "utf8");

        // Step 5: Print the final result
        console.log(data);

    } catch (err) {

        // Handle errors from the awaited operations
        console.log(err);
    }
};

createGreeting();
```

Look at how clean the code has become.

We can understand the entire execution flow from top to bottom.

```text
    createGreeting()
           |
           v
    Read user.txt
       (await)
           |
           v
    Get the username
           |
           v
    Create the message
           |
           v
   Write greeting.txt
       (await)
           |
           v
      File created
           |
           v
   Read greeting.txt
       (await)
           |
           v
      Get the data
           |
           v
      console.log()
```

Now let's understand what `async` and `await` actually do.

## What Does async Mean?

Consider:

```js
const createGreeting = async () => {

};
```

The `async` keyword tells JavaScript that this is an asynchronous function.

It also allows us to use `await` inside that function.

**One important rule:**

An async function always returns a Promise.

For example:

```js
const sayHello = async () => {
    return "Hello";
};
```

Even though we returned a normal string, JavaScript automatically wraps the result in a fulfilled Promise.

Conceptually:

```text
async function
      |
      v
 return "Hello"
      |
      v
 Promise
      |
      v
 fulfilled with "Hello"
```

## What Does await Mean?

Consider:

```js
const username = await fs.readFile("user.txt", "utf8");
```

We already know that `fs.readFile()` from `node:fs/promises` returns a Promise.

So what does `await` do?

It waits for that Promise to settle.

- If fulfilled, it gives us the resolved value.
- If rejected, it throws the rejection reason, which we can handle using `try/catch`.

Think of it like this:

```text
  fs.readFile()
        |
        v
     Promise
        |
        v
      await
        |
        v
  Wait for Promise
        |
        v
  Operation finishes
        |
        v
  Give us the result
        |
        v
  Continue execution
```

The variable `username` receives the actual file content, not the Promise itself.

## Does async/await Replace Promises?

No.

This is extremely important.

`async/await` is built on top of Promises.

Consider:

```js
const username = await fs.readFile("user.txt", "utf8");
```

The actual relationship is:

```text
     fs.readFile()
           |
           v
        Promise
           |
           v
         await
           |
           v
   Resolved file content
           |
           v
        username
```

We are still working with a Promise.

`await` simply provides a cleaner way to consume it.

> **Key Takeaway:** Promises handle asynchronous results. async/await gives us a cleaner syntax for working with those Promises.

---

# 9. Important: await Does Not Block Node.js

This is a common misunderstanding.

When we write:

```js
const username = await fs.readFile("user.txt", "utf8");
```

Does the entire Node.js application stop?

**No.**

The current async function pauses at the `await` expression until the Promise settles.

Meanwhile, Node.js can continue handling other work.

```text
       Node.js
          |
          v
    async function
          |
          v
        await
          |
          v
   Function pauses
          |
          ├──────────────> Node.js handles
          |                other work
          |
          v
   File operation finishes
          |
          v
   Promise settles
          |
          v
   Function continues
```

The important distinction:

- `await` pauses the execution of the current async function at that point.
- It does not block the entire Node.js application.

---

# 10. Error Handling: Three Approaches

Every asynchronous file operation can fail.

For example:
- The file doesn't exist.
- We don't have permission to access it.
- The file cannot be written.

Let's compare how we handle errors.

## A. Callback

```js
import fs from "node:fs";

fs.readFile("user.txt", "utf8", (err, data) => {

    if (err) {
        console.log(err);
        return;
    }

    console.log(data);
});
```

**Mechanism:** Check the `err` argument inside the callback.

## B. Promise

```js
import * as fs from "node:fs/promises";

fs.readFile("user.txt", "utf8")

    .then((data) => {
        console.log(data);
    })

    .catch((err) => {
        console.log(err);
    });
```

**Mechanism:** Use `.catch()` to handle Promise rejection.

## C. async/await

```js
import * as fs from "node:fs/promises";

const readFile = async () => {

    try {
        const data = await fs.readFile("user.txt", "utf8");

        console.log(data);

    } catch (err) {
        console.log(err);
    }
};

readFile();
```

**Mechanism:** Use `try/catch` to handle errors thrown by rejected awaited Promises.

---

# 11. Quick Comparison: Callbacks vs Promises vs async/await

All three approaches solve the same problem:

**How do we handle the result of an asynchronous operation?**

| Feature | Callback | Promise | async/await |
|---|---|---|---|
| Result handling | Callback function | `.then()` | `await` |
| Error handling | Check `err` | `.catch()` | `try/catch` |
| Readability | Can become nested | Flatter chaining | Usually easiest to follow |
| Dependent operations | Nested callbacks | Promise chaining | Sequential-looking code |
| Best use | APIs that require callbacks | Promise-based chains | Most modern sequential async logic |

## When Should I Use Which?

**Callbacks**

Use them when:
- Working with an API that specifically expects callbacks.
- Maintaining older Node.js code.

**Promises**

Use them when:
- Working directly with Promise-based APIs.
- You need `.then()` chaining.
- You need to coordinate multiple asynchronous operations.

**async/await**

Use it when:
- Writing modern Node.js backend code.
- Performing multiple dependent asynchronous operations.
- You want readable code with straightforward error handling.

> **My Recommendation:** As a backend developer, become comfortable with Promises first, then use async/await as your default style for most sequential asynchronous operations.

---

# 12. The Complete Mental Model

Let's connect everything we've learned.

```text
              ASYNCHRONOUS OPERATION
                       |
                       v
               Operation takes time
                       |
                       v
                We need its result
                       |
            ┌──────────┴──────────┐
            |                     |
            v                     v
         Callback              Promise
            |                     |
            v              ┌──────┴──────┐
      Callback function     |             |
            |               v             v
            v            .then()       async/await
       Check err             |             |
                             v             v
                         .catch()       try/catch
```

Remember these three mental models:

### Callback

> "When this operation finishes, execute this function."

### Promise

> "When this Promise succeeds, execute the next `.then()`."

### async/await

> "Wait for this Promise here, give me its result, and continue."

---

# 13. What I Should Remember

```text
fs
→ Node.js built-in File System module.

node:fs
→ Callback-based and other File System APIs.

node:fs/promises
→ Promise-based File System APIs.

readFile()
→ Reads file contents.

writeFile()
→ Creates a file or replaces its existing contents.

Callback
→ Function executed when an asynchronous operation completes.

Promise
→ Represents the eventual result of an asynchronous operation.

resolve()
→ Fulfills a Promise with a result.

reject()
→ Rejects a Promise with a reason.

.then()
→ Handles successful Promise results.

.catch()
→ Handles Promise rejections.

async
→ Declares an async function that always returns a Promise.

await
→ Waits for a Promise and gives its fulfilled value.

try/catch
→ Handles errors from awaited operations.

async/await
→ Cleaner syntax built on top of Promises.
```

## Final Takeaway

The most important thing to understand is not the syntax. It's the relationship between asynchronous operations and their results.

```text
       CREATE A PROMISE
              |
              v
      resolve() / reject()
              |
              v
      CONSUME A PROMISE
              |
        ┌─────┴─────┐
        v           v
     .then()      await
        |
        v
     .catch()
```

Callbacks, Promises, and async/await are different ways of handling asynchronous operations.

**Promises are the foundation. async/await makes working with them easier.**

Once this relationship is clear, handling asynchronous operations in Node.js becomes much easier.