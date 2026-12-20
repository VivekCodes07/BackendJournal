/*
  ============================================================
  NODE.JS: SYNCHRONOUS VS. ASYNCHRONOUS EXECUTION (DEEP DIVE)
  ============================================================

  OBJECTIVE:
    Understand *exactly* how Node.js executes file system operations
    line by line across four different programming styles.

  THE TASK (identical in all 4 phases):
    1. Read a username from "user.txt"
    2. Build a greeting string: `Hello ${username}`
    3. Write the greeting into "greeting.txt"
    4. Read the content of "greeting.txt" back
    5. Print the final greeting

  THE TEST HARNESS:
    console.log("Hello");
    <approachFunction>();
    console.log("World");

  Watch WHEN "World" prints and WHEN "Result:" prints.
  That single difference reveals how the Event Loop works.

  KEY MENTAL MODEL:
    - JavaScript itself is single-threaded (one Call Stack).
    - Node.js offloads slow async I/O (like reading/writing files)
      to the OS / libuv thread pool so the Call Stack stays free.
    - Synchronous (*Sync) methods skip offloading and FREEZE the
      Call Stack until the disk responds.
*/

import fs from "node:fs";
import fsPromises from "node:fs/promises";


/*
  ============================================================
  PHASE 1: SYNCHRONOUS OPERATIONS (BLOCKING)
  ============================================================

  EXPECTED CONSOLE OUTPUT:
    Hello

    --- SYNCHRONOUS APPROACH ---
    Result: Hello <username>
    World

  LINE-BY-LINE EXECUTION TRACE:
    1. Main script prints "Hello".
    2. Enters synchronousApproach().
    3. Prints "--- SYNCHRONOUS APPROACH ---".
    4. fs.readFileSync("user.txt") FREEZES the entire JS thread.
       Node waits until the OS finishes reading the file.
       Nothing else can run during this pause.
    5. File text is returned and stored in `username`.
    6. `message` string is created in memory.
    7. fs.writeFileSync("greeting.txt") FREEZES the thread again
       until all bytes are written to disk.
    8. fs.readFileSync("greeting.txt") FREEZES the thread a third
       time until the file is read back.
    9. Prints "Result: Hello <username>".
   10. Exits synchronousApproach().
   11. Main script finally reaches and prints "World".

  ERROR HANDLING:
    If any *Sync method fails (e.g., user.txt is missing), it
    throws immediately. Execution jumps straight to catch (error),
    skipping the remaining lines inside try.
*/

function synchronousApproach() {
  console.log("\n--- SYNCHRONOUS APPROACH ---");

  try {
    // STEP 1: Blocks the Call Stack until user.txt finishes reading.
    // Returns the file content directly (no callback or Promise).
    const username = fs.readFileSync("user.txt", "utf8");

    // STEP 2: Runs only after Step 1 completely finishes.
    const message = `Hello ${username}`;

    // STEP 3: Blocks the Call Stack until greeting.txt finishes writing.
    fs.writeFileSync("greeting.txt", message);

    // STEP 4: Blocks the Call Stack again until greeting.txt is read.
    const data = fs.readFileSync("greeting.txt", "utf8");

    // STEP 5: All 3 blocking disk operations are done.
    console.log("Result:", data);
  } catch (error) {
    // Catches thrown errors from any line inside `try`.
    console.error("Error:", error.message);
  }
}


/*
  ============================================================
  PHASE 2: ASYNCHRONOUS WITH CALLBACKS (NON-BLOCKING)
  ============================================================

  EXPECTED CONSOLE OUTPUT:
    Hello

    --- CALLBACK APPROACH ---
    World
    Result: Hello <username>

  LINE-BY-LINE EXECUTION TRACE:
    [SYNCHRONOUS - runs immediately on the Call Stack]
    1. Main script prints "Hello".
    2. Enters callbackApproach().
    3. Prints "--- CALLBACK APPROACH ---".
    4. fs.readFile("user.txt", ...) is called:
       - Hands the read job to Node's background I/O pool.
       - Registers the arrow function (error, username) => {...}.
       - Returns immediately (returns undefined).
    5. Exits callbackApproach().
    6. Main script prints "World".
       (Call Stack is now empty! Node waits for background I/O.)

    [ASYNCHRONOUS - runs later via the Event Loop]
    7. OS finishes reading user.txt -> 1st callback is queued & runs.
       - Checks `if (error)`. Since null, continues.
       - Builds `message = Hello <username>`.
       - Starts fs.writeFile("greeting.txt", ...) in the background
         and registers the 2nd callback.
       - 1st callback finishes and exits the Call Stack.
    8. OS finishes writing greeting.txt -> 2nd callback runs.
       - Checks `if (error)`. Since null, continues.
       - Starts fs.readFile("greeting.txt", ...) in the background
         and registers the 3rd callback.
       - 2nd callback finishes and exits the Call Stack.
    9. OS finishes reading greeting.txt -> 3rd callback runs.
       - Checks `if (error)`. Since null, continues.
       - Prints "Result: Hello <username>".

  WHY ARE THEY NESTED ("CALLBACK HELL")?
    Each step depends on the previous step finishing:
      - Can't build greeting before `username` arrives.
      - Can't read greeting.txt before writing finishes.
    So each next call must live *inside* the previous callback.

  ERROR-FIRST CONVENTION: (error, result)
    - If an operation fails: `error` is an Error object, `result` is undefined.
    - If it succeeds: `error` is null, `result` holds the data.
*/

function callbackApproach() {
  console.log("\n--- CALLBACK APPROACH ---");

  // STEP 1: Start reading user.txt in the background (NON-BLOCKING).
  fs.readFile("user.txt", "utf8", (error, username) => {
    // Runs LATER when reading user.txt finishes.
    if (error) {
      console.error("Error:", error.message);
      return; // Stop here so Step 2-5 do not run.
    }

    // STEP 2: Safe to build the greeting now that `username` exists.
    const message = `Hello ${username}`;

    // STEP 3: Start writing greeting.txt in the background.
    fs.writeFile("greeting.txt", message, (error) => {
      // Runs LATER when writing greeting.txt finishes.
      // (writeFile passes no data result, only `error`.)
      if (error) {
        console.error("Error:", error.message);
        return;
      }

      // STEP 4: Start reading greeting.txt in the background.
      fs.readFile("greeting.txt", "utf8", (error, data) => {
        // Runs LATER when the second read finishes.
        if (error) {
          console.error("Error:", error.message);
          return;
        }

        // STEP 5: All 3 async operations succeeded.
        console.log("Result:", data);
      });
    });
  });
}


/*
  ============================================================
  PHASE 3: ASYNCHRONOUS WITH PROMISES (NON-BLOCKING)
  ============================================================

  EXPECTED CONSOLE OUTPUT:
    Hello

    --- PROMISE APPROACH ---
    World
    Result: Hello <username>

  WHAT IS A PROMISE?
    An object representing a future result with 3 possible states:
      - PENDING   : Still working in the background.
      - FULFILLED : Finished successfully (has a value).
      - REJECTED  : Failed (has an error/reason).

  LINE-BY-LINE EXECUTION TRACE:
    [SYNCHRONOUS - runs immediately on the Call Stack]
    1. Main script prints "Hello".
    2. Enters promiseApproach().
    3. Prints "--- PROMISE APPROACH ---".
    4. fsPromises.readFile("user.txt") starts reading in the background
       and IMMEDIATELY returns a PENDING Promise object.
    5. .then(), .then(), .then(), and .catch() attach handler functions
       to the chain. NONE of those handlers execute yet!
    6. Exits promiseApproach().
    7. Main script prints "World".
       (Call Stack is now empty! Node waits for the first Promise.)

    [ASYNCHRONOUS - runs later in the Microtask Queue]
    8. user.txt finishes reading -> 1st Promise FULFILLS with `username`.
       - 1st .then(username) runs as a microtask.
       - Builds `message`.
       - Calls fsPromises.writeFile(...) and RETURNS its new Promise.
    9. greeting.txt finishes writing -> 2nd Promise FULFILLS with undefined.
       - 2nd .then() runs as a microtask.
       - Calls fsPromises.readFile("greeting.txt") and RETURNS its Promise.
   10. greeting.txt finishes reading -> 3rd Promise FULFILLS with `data`.
       - 3rd .then(data) runs as a microtask.
       - Prints "Result: Hello <username>".

  WHY `return` IS CRITICAL:
    Returning a Promise inside .then() tells the chain:
    "Wait for this new Promise to settle before calling the next .then()."
    If you forget `return`, the next .then() runs immediately with undefined!

  ERROR HANDLING:
    If ANY Promise in the chain rejects, JavaScript skips all remaining
    .then() blocks and jumps straight to .catch(error).
*/

function promiseApproach() {
  console.log("\n--- PROMISE APPROACH ---");

  // STEP 1: Kick off readFile and immediately get a PENDING Promise.
  fsPromises
    .readFile("user.txt", "utf8")

    .then((username) => {
      // Runs as a microtask once user.txt Promise fulfills.
      // STEP 2: Create the greeting.
      const message = `Hello ${username}`;

      // STEP 3: Start writing and RETURN the Promise to link the chain.
      return fsPromises.writeFile("greeting.txt", message);
    })

    .then(() => {
      // Runs once writeFile Promise fulfills (resolves to undefined).
      // STEP 4: Start reading greeting.txt and RETURN its Promise.
      return fsPromises.readFile("greeting.txt", "utf8");
    })

    .then((data) => {
      // Runs once the second readFile Promise fulfills.
      // STEP 5: Display the result.
      console.log("Result:", data);
    })

    .catch((error) => {
      // Single error handler for ALL 3 steps above.
      console.error("Error:", error.message);
    });
}


/*
  ============================================================
  PHASE 4: ASYNCHRONOUS WITH ASYNC / AWAIT (NON-BLOCKING)
  ============================================================

  EXPECTED CONSOLE OUTPUT:
    Hello

    --- ASYNC / AWAIT APPROACH ---
    World
    Result: Hello <username>

  CORE RULES TO REMEMBER:
    1. `async` makes a function always return a Promise.
    2. An `async` function runs SYNCHRONOUSLY right up until
       its very first `await`.
    3. `await` pauses ONLY its own async function—never the
       main thread or the code outside it.
    4. Under the hood, async/await is still 100% Promises.

  LINE-BY-LINE EXECUTION TRACE:
    [SYNCHRONOUS - runs immediately on the Call Stack]
    1. Main script prints "Hello".
    2. Enters asyncAwaitApproach().
    3. Prints "--- ASYNC / AWAIT APPROACH ---".
       (Still synchronous because no `await` has been reached yet!)
    4. Enters `try` block and reaches:
       `const username = await fsPromises.readFile("user.txt", "utf8");`
       - First, readFile() starts reading in the background and
         returns a PENDING Promise.
       - Next, `await` PAUSES asyncAwaitApproach() right here,
         saves its spot, and hands control back to the main script
         (returning a pending Promise to the caller).
    5. Main script prints "World".
       (Call Stack is now empty! Node waits for user.txt.)

    [ASYNCHRONOUS - resumes later in the Microtask Queue]
    6. user.txt finishes reading -> Promise fulfills with text.
       - asyncAwaitApproach() resumes. Text is assigned to `username`.
    7. Builds `message = Hello <username>` (synchronous).
    8. Hits second `await` on writeFile("greeting.txt", message):
       - Starts writing in the background.
       - PAUSES asyncAwaitApproach() a second time.
    9. greeting.txt finishes writing -> function resumes.
   10. Hits third `await` on readFile("greeting.txt", "utf8"):
       - Starts reading in the background.
       - PAUSES asyncAwaitApproach() a third time.
   11. greeting.txt finishes reading -> function resumes.
       - Text is assigned to `data`.
   12. Prints "Result: Hello <username>".
   13. Function finishes. The Promise returned at step 4 fulfills.

  ERROR HANDLING:
    If any awaited Promise rejects, `await` throws that error right
    at that line. Execution jumps immediately to `catch (error)`,
    skipping the remaining lines inside `try`.
*/

async function asyncAwaitApproach() {
  console.log("\n--- ASYNC / AWAIT APPROACH ---");

  try {
    // STEP 1: Starts readFile, then PAUSES this function here.
    // Main script immediately continues and prints "World".
    const username = await fsPromises.readFile("user.txt", "utf8");

    // STEP 2: Resumes here once user.txt finishes reading.
    const message = `Hello ${username}`;

    // STEP 3: Starts writeFile, then PAUSES this function again.
    await fsPromises.writeFile("greeting.txt", message);

    // STEP 4: Resumes after write finishes, starts readFile, PAUSES again.
    const data = await fsPromises.readFile("greeting.txt", "utf8");

    // STEP 5: Resumes after final read finishes.
    console.log("Result:", data);
  } catch (error) {
    // Catches rejections thrown by ANY of the 3 `await` lines above.
    console.error("Error:", error.message);
  }
}


/*
  ============================================================
  EXECUTION CONTROLLER
  ============================================================

  Defining a function does not run it.
  Uncomment ONE function at a time so the approaches don't
  read/write the same files at the exact same time.
*/

console.log("Hello");

// synchronousApproach();
// callbackApproach();
// promiseApproach();
asyncAwaitApproach();

console.log("World");


/*
  ============================================================
  SIDE-BY-SIDE CHEAT SHEET
  ============================================================

  APPROACH     | BLOCKS THREAD? | "WORLD" PRINTS...   | ERROR HANDLING
  -------------+----------------+---------------------+----------------
  Synchronous  | YES            | AFTER Result        | try / catch
  Callbacks    | NO             | BEFORE Result       | if (error) x3
  Promises     | NO             | BEFORE Result       | .catch() x1
  Async/Await  | NO (outside)   | BEFORE Result       | try / catch x1

  WHAT TO REMEMBER:
    - Callbacks:   Original Node.js pattern; prone to nesting.
    - Promises:    Flatter chains; always `return` the next Promise.
    - Async/Await: Cleanest syntax on top of Promises; reads top-to-bottom
                   inside the function while staying non-blocking outside.
*/