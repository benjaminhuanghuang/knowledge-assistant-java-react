# Stream

Spring MVC 对 Flux<String> 的默认处理方式是——只有当响应媒体类型是"流式类型"（text/event-stream、application/x-ndjson 等）时才会逐个元素边产生边写出；否则它会等整个 Flux 完成，把所有元素收集成一个列表后一次性写出。

chatApi.ts：sendStreamChat 按 SSE 帧解析（data:...\n\n，支持跨网络包边界缓冲）。
