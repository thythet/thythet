# Khmer sermon transcripts

## Listening and reading

Choose CC beside the duration. Set the number of words, font, size, weight, background, contrast, line spacing and placement. To read the whole sermon, tap the three dots or More beside the description, then choose Transcript. Tap the dots or Less to hide the row again. Select Aa for independent reading preferences. Each account keeps its preferences in that browser. Tap text to jump to its time. Scrolling by hand temporarily suspends automatic scrolling.

Open the three dots on the image and choose the download icon, or choose Download in the reader. Plain TXT, timed TXT, SRT and VTT downloads follow the selected recording. The subtitle formats use the chosen caption length. The transcript stays separate from the post description.

## Free device mode

Transcription runs on your device by default. It requires no billing account, cloud function or transcription API key. Leave **Transcribe new audio in Khmer** checked. Publish an MP3 through the usual uploader and keep the app open. The first run fetches a multilingual Whisper Base model and WebAssembly runtime. Use Wi-Fi and a desktop for long sermons. Speech recognition uses this device, which can take time and memory. The original audio still goes to the configured hosting service as part of the normal upload. For a new upload, the app reuses the same MP3 for transcription. For pasted links, older posts or an unavailable local file, the audio host must allow the browser to read the recording. If the browser suspends processing, reopen Transcript and choose Transcribe. To avoid the model download, turn off transcription before posting.

A device draft lives in IndexedDB under the signed-in account, post and recording URL. It stays in that browser and can be lost if site data is cleared. Download a backup. Other listeners do not receive your draft automatically. Signed-in listeners with access can prepare their own drafts or import a timed transcript that you send them.

Import accepts UTF-8 TXT with [mm:ss] or [hh:mm:ss.sss] markers, SRT and WebVTT. Check the text, then save. Timing within long cues is estimated. Khmer word boundaries vary by browser. Always review Bible names, verse references and the congregation’s responses. Some fonts use a synthesized weight.

## Optional shared background service

This release sets `sharedTranscription: false` in `index.html`. The app skips all requests to the transcription service. Only when explicitly enabled does the client check the project's posts3Transcript endpoint without credentials. A working version 1 endpoint enables Groq for new uploads, remote drafts and sharing. Review each draft before pressing Publish, or enable the separate automatic publishing switch in the composer. Device drafts remain local until the author or admin explicitly saves or publishes them through the connected service. Data is never pasted into the public post caption.

Firebase Functions deployment requires Blaze. Only proceed if the project owner has already chosen to use a billing-enabled project. Hosting, storage, task dispatch, secret storage, compute and network use may incur charges. Keep Groq on its free plan. The service reserves up to 1,800 seconds per rolling hour and 7,200 per rolling day across all users. It backs off when the provider returns 429. These application limits cannot guarantee a zero bill. Keep the provider account on its intended tier.

### Operator setup

1. Confirm the Firebase project, database region, authorized web origins and verified administrator identity in the service configuration. The app uses its existing Firebase Auth accounts, sermonPosts, sermonUsers and sermonFollows. Verify that clients cannot change another author's identity, permissions or protected profile fields.
2. Check that the separate top-level Realtime Database path sermonTranscriptsV1 denies **all** direct client reads and writes, including at the root. Parent grants cascade. Keep the app’s existing rules intact. Use the database rules simulator with a signed-out user, a signed-in listener and a publisher. The service uses the Admin SDK and validates each caller separately. Do not deploy if parent grants expose this path.
3. As the project owner, use a current Firebase CLI with Node 22. From posts3, run the commands below. The secret command asks privately for the key. Do not place it in source files, client settings, issue comments or chat.

```sh
firebase login
npm --prefix transcript-service install
firebase functions:secrets:set POSTS3_GROQ_KEY --project thythet-podcast
firebase deploy --only functions:posts3-transcripts --project thythet-podcast
```

Only deploy this dedicated codebase. The task handler must remain IAM-protected. Verify Cloud Tasks can invoke posts3TranscribeTask and the runtime service account can enqueue tasks, act as the task invoker and access the database. Grant only the necessary project roles. Check the private path before enabling traffic. A public GET on the posts3Transcript function should return version 1. A request to generate or edit must require a verified owner or admin.

4. To opt into the shared service after deployment, set `sharedTranscription: true` in the transcript installer in `index.html` and publish the page. Reload and confirm the composer mentions Groq. Publish one short approved test MP3. Check draft visibility, publishing, a private recording, a second track, playback after reopening, and a signed-out share. For an existing post, use Transcript and Transcribe. Background processing only accepts uploaded Cloudinary MP3 files. Unsupported sources can use timed imports or on-device processing. Jobs process up to ten minutes per task. Quota exhaustion can delay completion. Removing a post permanently triggers transcript cleanup. Soft-deleted posts and their drafts stay unavailable during recovery.

## Tests

From posts3, run `npm install` and `npm test`. Tests use simulated identity, player, speech and network responses. They never write to a real database. Check a real recording with a native Khmer speaker before automatically publishing.
