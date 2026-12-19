# inside-the-context-window

Token Station is a 3D railway in a language model. Write a prompt, follow its words through the gate and take the side bridges to Memory Grove and Lens Lookout. The last six completed trails become books you can reopen in the grove. A new question starts another trail without resetting the world.


https://github.com/user-attachments/assets/2288dfe2-8c3b-4604-bf57-3ecf1879a723


## Language and accessibility

[Play Token Station](https://token-station.true-line.ai). Choose English or Spanish on the boarding pass or in Help (**H**). A link with `?lang=es` or `?lang=en` takes priority over your saved choice, then the browser language. The interface, station signs and built-in guide switch during play. Team and place names, player messages and saved answers stay as written. The recorded defense example is in English. SmolLM2 and robot chat work best in English.

Walk with **WASD** or the arrow keys. Use **I J K L** to look around and **C** to center the camera. Use **Tab** to reach the crew list and select a player by name. Location, objectives, progress and incoming messages have text feedback for assistive technology. Navigating the 3D platforms still relies on sight.

**Reduce motion** in Help follows your system preference until you change it. It skips the return ride after a fall and disables jetpack zoom and automatic camera turns in defense.

The first interaction starts a soft original score. Open Help and uncheck **Background music** to keep just the effects. The speaker button mutes everything. Audio pauses when you switch tabs.

## Version, privacy and licenses

Open **Help** to see the game version from `package.json`. Both Help and the multiplayer boarding pass include the privacy policy, code of conduct and license summary in English and Spanish. Opening a panel preserves your current game and form entries.

Token Station’s original code and artwork are available under the [MIT License](LICENSE). Third-party software and model files retain their own terms. Both builds generate [the license texts and notices](https://token-station.true-line.ai/licenses.txt) in `licenses.txt` from the project license, installed packages and the files in `licenses/`. The model downloads separately under [Apache 2.0](https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct/tree/a10cc1512eabd3dde888204e902eca88bddb4951).

The web runtime package omits the license files. The Microsoft MIT license and supplemental cross-platform notices in `licenses/` come from the [ONNX Runtime 1.22.0 release](https://pypi.org/project/onnxruntime/1.22.0/). The notice file covers multiple builds. The generated list identifies the installed web and common versions. Review the notices when updating dependencies.

## Explore the network

Take the first left off the railway. Jump from the luminous circle on the Memory Grove bridge to enter Neuron City. Jump again to follow the signal, or aim toward a connected neuron as you jump. The circuit splits in two and rejoins. Return by the other branch to light all 12 neurons. The visual pulses respond to prompt submissions, model activity and landings. They illustrate the network metaphor and do not display internal model activations.

In Memory Grove, use a floating book’s shadow to line up a jump. Catching a book opens the saved exchange. The book stays available through the grove’s reading menu.

Jump off a ledge for an automatic boost. Hold jump to rise, steer with the movement controls and release to descend. The jetpack has 3.6 seconds of thrust and recharges faster on the ground. An empty pack must recover to 20% before it can fire again. If you fall into the clouds, you become a white signal in the teal pipes and ride back to Token Station. Your trail, conversation, books and lit neurons stay with you.

Explore 27 floating islands, including the pink trees, waterfall gardens and miniature castles. Aim for the green tiles, release thrust above them and use your shadow to line up the landing. The flight ceiling is 12 units above each launch point. Rest on intermediate islands to reach higher ones. Open Help to check your discovery count.

## Defend the signal

Select the shield or press **G** to enter Neuron City. An OpenAI drone threatens one pad at a time. Land on the amber pad to intercept it. If the pad turns red, the white pulses and the message at Crown Terrace freeze until you land there. Tap jump without steering to follow the shortest sequence of linked pads. You can also fly freely. Select **See castle** after delivery to read the sign or **Leave** to resume exploring.

The round replays the latest completed SmolLM2 answer. With no model answer yet, a recorded SmolLM2 example about computer bits works offline. The highlighted text advances at visible output-token boundaries, grouping partial characters until they decode. A language model uses earlier tokens when predicting the next one. The twelve pads and interruptions are game mechanics. Pausing the replay leaves model inference, conversation history and books untouched.

## Play together

On the hosted Site, choose a nickname and team to join the station, or select **Play solo**. Up to 12 couriers share one station. A returning player can review their last saved nickname, role and team before joining. Joining again with the same nickname moves that courier to this tab and starts a fresh chat session. Two different names can play at once per account or guest ID. A saved nickname does not reserve it offline. Everyone in the room sees your nickname, role and movement. Scout, Healer, Tank and Engineer change your gear. All four use the same robot voice. Your progress, prompts, books and defense round stay in your tab.

Pick one of 13 teams on your boarding pass. Try different uniforms and turn the courier around before joining. Your first pick is locked until the following Sunday. Open the crew list on Sunday (00:00–23:59 UTC) to switch once. Keeping your team takes no action. Nickname and role changes are independent of team choice.

The server saves your last successful nickname, role, team and pick time under a hash of your Site account ID or a random guest ID stored in the browser. Tabs sharing that identity share one team. Guest choices do not follow you to a different browser or hostname or survive clearing site data. If browser storage is unavailable, the guest ID lasts only for the tab.

Click a courier, their name or a row in the crew list. Type a message of up to 160 characters and press Enter to preview it. SmolLM2 rewrites the message on your device in a robot voice. Common game phrases use constrained generation to keep important details intact. Threats can turn into a neutral cooldown message. Other messages use open-ended generation with basic checks. Read the preview carefully because the model can change the meaning. The first download is about 390 MB. If the model is unavailable, the message stays unsent. Press **Send** or Enter again to send only the rewrite to the server and show it in a bubble to the selected player. Use **Mute** to hide that player’s messages for this session. **×** or Escape restores the prompt bar.

The server checks nicknames, message content and sending rate. The filters are English-focused, can miss abuse and can flag harmless messages. A modified client can skip local inference. Avoid sharing personal details. The server stores guest presence and recent messages in D1. Bubbles are delivered only to the recipient for up to 18 seconds and cleaned up on room activity. Leaving removes the guest and associated messages. Players fade out and disconnect after five minutes without play. Background polling does not count as activity. A lost connection expires after 45 seconds. Expired sessions are cleared on the next join or profile update.

The hosted build needs a D1 binding named `DB` and the ordered SQL migrations from `drizzle/`. Set `"d1": "DB"` in the hosting manifest and run `npm run build:site`. To test, open the Site in two tabs with different nicknames. The local static build is solo.

### Force fields

After joining, press **F** or tap **Field** to surround your courier with your team colors. Run into another player on the ground to push them in the direction you’re moving. Two fields cancel the push. Jump to dodge. A slide respects obstacles and platform edges.

The field runs for six seconds on a full cell. A hit or a clash costs another 20%. Switch it off to recharge. Charging starts after half a second and takes nine seconds from empty. You can switch it back on at 34%. Flight has its own battery.

The room shares the field state with movement. Each tab checks contact between successive position updates and handles its own slide. Lag can affect hit timing. One contact cannot keep pushing, and a one-second cooldown limits repeated hits.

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
| Look around | Drag or I J K L |
| Toggle your team field | F or Field |
| Jump or follow a neuron link | Tap Space or the jump button |
| Fly | Hold Space or the jump button, release to descend |
| Start or leave signal defense | G or the shield button |
| Talk or inspect | E or the nearby action button |
| Write a prompt | Enter or select the prompt bar |
| Return to station | R or the home icon |
| Route and model settings | H or the question mark |

## Ask the station

Send a question to start a word trail and see the answer as you walk. The reply stays open while you move and jump. Minimize it with **−** and select the status button to reopen it. **Stop** cancels the current answer. **Retry question** tries again without resetting the trail.

AI replies are on by default. Your first AI question starts a download of about 390 MB including ONNX Runtime and [SmolLM2-360M-Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct). The browser fetches model files from Hugging Face. Prompts and replies stay in the tab. SmolLM2 runs in a WebAssembly worker with the last three exchanges for context and a 128-token response limit. The small model can be inaccurate. The game’s visible word tiles are independent of the model tokenizer.

Try “Why is the sky blue?” for a generated answer. For common game directions and a few glossary questions, the **Station guide** supplies labeled, prewritten answers without loading the model. Try “How do I get to Neuron City?” or “What is the KV cache?”

To play without replies, switch off **AI replies** above the prompt before sending, use **H → Turn off replies** during play, or open `/?localModel=0` to disable the feature. The game keeps the last 15 exchanges in chat. Trails and chat last until the tab reloads. The browser can cache model files between sessions. Loading can fail on devices with limited memory or networks that block Hugging Face.

## Check OpenAI access on ChatGPT Sites

Run `npm run build:site` for the server-backed version, with assets in `dist/client` and the Worker in `dist/server/index.js`. The static build omits the access check.

In the hosted game, press **H → Check OpenAI access** or open `/?checkOpenAI=1`. The page checks for the ChatGPT widget’s `window.openai.sendFollowUpMessage` function without invoking it. The server reports whether Sites supplied a visitor identity and whether `OPENAI_API_KEY` is set. It calls the OpenAI model list and sends empty JSON objects to Responses and Chat Completions. It supplies no authorization header, forwards no visitor data and requests no generation. The results show whether these requests were authenticated. Even a successful model list does not establish who would pay for generation.
