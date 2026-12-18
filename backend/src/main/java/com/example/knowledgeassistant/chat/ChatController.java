package com.example.knowledgeassistant.chat;

import jakarta.validation.Valid;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Flux;

@RestController
@RequestMapping("/api")
public class ChatController {

	private final ChatClient chatClient;

	public ChatController(ChatClient.Builder chatClientBuilder) {
		this.chatClient = chatClientBuilder.build();
	}

	@PostMapping("/chat")
	ChatResponse chat(@Valid @RequestBody ChatRequest request) {
		String answer = chatClient.prompt()
				.user(request.message())
				.system("You are a helpful assistant.")
				.call()
				.content();

		return new ChatResponse(answer);
	}

	@PostMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
	Flux<String> chatStream(@Valid @RequestBody ChatRequest request) {
		return chatClient.prompt()
				.user(request.message())
				.system("You are a helpful assistant.")
				.stream()
				.content();
	}
}
