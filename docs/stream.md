# Stream

Spring MVC 对 Flux<String> 的默认处理方式是——只有当响应媒体类型是"流式类型"（text/event-stream、application/x-ndjson 等）时才会逐个元素边产生边写出；否则它会等整个 Flux 完成，把所有元素收集成一个列表后一次性写出。

chatApi.ts：sendStreamChat 按 SSE 帧解析（data:...\n\n，支持跨网络包边界缓冲）。

```sh
curl -s -N -X POST http://localhost:8080/api/stream \
  -H "Content-Type: application/json" \
  -d '{"message":"Count from 1 to 5, one number per line, nothing else."}' \
  --max-time 15 2>&1 | od -c | head -40
```

## Frontend

前端没有用 EventSource，而是用 fetch + 手动解析 SSE 文本格式，逻辑在 chatApi.ts 的 sendStreamChat，StreamChatPage.tsx 只是调用它并传一个回调：

StreamChatPage.tsx:144 调用 sendStreamChat(question, onChunk)，onChunk 是个闭包。
sendStreamChat 内部用 response.body.getReader() 拿到 ReadableStreamDefaultReader，循环 reader.read() 读原始字节，用 TextDecoder 解成文本，攒进一个 buffer 字符串里。
按 SSE 协议的分隔符 \n\n 切出一个个 event，再从每行里去掉 data: 前缀，把同一个 event 里的多行 data: 拼起来，得到这个 event 的内容。
每解析出一个完整 event 就调一次 onChunk(data)。
onChunk 回调（StreamChatPage.tsx:144-169）做的事：

第一次收到数据：setConversations 新增一条 role: "assistant" 的消息，内容就是这第一个 chunk。
之后每次收到数据：setConversations 用 .map 找到那条消息，把新 chunk 拼接到它的 content 后面。
每次 onChunk 都会触发一次 setConversations，也就是一次 React 状态更新 → 重新渲染，这就是"打字机效果"的来源：只要网络层真的一块一块地把数据推过来，这段代码就应该把它们一块一块地渲染出来。

## SSE

SSE 本身就是"一个 HTTP 响应，一直不关闭，持续往里写 data: 事件"，用什么请求方法都行。
浏览器自带的 EventSource 设计得比较早，只能发 GET，而且不能自定义请求头。

而 /api/stream 是 POST，需要带 JSON body（{"message": ...}），EventSource 做不到，所以只能用 fetch + 手动解析。

额外好处：fetch 版本还能用 AbortController 主动取消请求（EventSource 取消后还会自动重连，行为不可控），这点现在代码里虽然没用到，但是之后要加"停止生成"按钮时会需要。
