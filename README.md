# inside-the-context-window

Token Station is a 3D railway in a language model. Write a prompt, follow its words through the gate and take the side bridges to Memory Grove and Lens Lookout. The last six completed trails become books you can reopen in the grove. A new question starts another trail without resetting the world.

## Explore the network

Take the first left off the railway. Jump from the luminous circle on the Memory Grove bridge to enter Neuron City. Jump again to follow the signal, or aim toward a connected neuron as you jump. The circuit splits in two and rejoins. Return by the other branch to light all 12 neurons. The visual pulses respond to prompt submissions, model activity and landings. They illustrate the network metaphor and do not display internal model activations.

In Memory Grove, use a floating book’s shadow to line up a jump. Catching a book opens the saved exchange. The book stays available through the grove’s reading menu.

## Play locally

With Node.js 22 or later and Python 3 installed, run

```sh
npm ci
npm test
npm start
```

Open http://127.0.0.1:3000 in a WebGL 2 browser. `npm run build` generates a static site in `dist/`. Serve it over HTTPS or localhost so the model worker and browser cache are available. The build uses the browser runtime only. The project disables npm install scripts to skip native CUDA downloads.

| Action | Controls |
|---|---|
| Move | WASD, arrow keys or touch stick |
| Look around | Drag |
| Jump | Space or touch jump button |
| Talk or inspect | E or the nearby action button |
| Write a prompt | Enter or select the prompt bar |
| Return to station | R or the home icon |
| Route and model settings | H or the question mark |

## Check OpenAI access on ChatGPT Sites

The default game starts each trail immediately with replies off. Prompts, books and progress stay in the tab. Run `npm run build:site` for the server-backed version, with assets in `dist/client` and the Worker in `dist/server/index.js`. The static build omits the access check.

In the hosted game, press **H → Check OpenAI access** or open `/?checkOpenAI=1`. The page checks for the ChatGPT widget’s `window.openai.sendFollowUpMessage` function without invoking it. The server reports whether Sites supplied a visitor identity and whether `OPENAI_API_KEY` is set. It calls the OpenAI model list and sends empty JSON objects to Responses and Chat Completions. It supplies no authorization header, forwards no visitor data and requests no generation. The results show whether these requests were authenticated. Even a successful model list does not establish who would pay for generation.

## Local model

Open `/?localModel=1` to enable the original model choices for this tab. For local development, use [the flagged build](http://127.0.0.1:3000/?localModel=1).

Choose **Explore only** for the 3D world without inference. **Load model** starts an optional first download of about 390 MB including ONNX Runtime and [SmolLM2-360M-Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct). The browser requests model assets from Hugging Face. User text stays in this tab. Replies stream from a WebAssembly worker with the last three exchanges for context and a 128-token generation limit. The small model can be inaccurate. The visible tiles group words and punctuation for gameplay independently of the model tokenizer.

Trails and chat last until the tab reloads. The game keeps the last 15 exchanges in the chat view. The browser can cache the model files between sessions. Loading can fail on devices with limited memory or networks that block Hugging Face. Explore mode still works.
