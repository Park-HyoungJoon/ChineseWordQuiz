package com.example.demo.controller;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.demo.dto.BulkInsertResponse;
import com.example.demo.entity.Vocabulary;
import com.example.demo.repository.VocabularyRepository;
import com.fasterxml.jackson.databind.SerializationFeature;

import lombok.RequiredArgsConstructor;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;


@RestController
@RequestMapping("/api/vocab")
@RequiredArgsConstructor
@CrossOrigin(origins = {"http://localhost","http://localhost:80","http://localhost:3000", "http://localhost:5173"})
public class VocabularyController {

    private static final Logger log = LogManager.getLogger(VocabularyController.class);
    private final VocabularyRepository repository;
	private final ObjectMapper objectMapper = new ObjectMapper();
	
	
	// HttpClient는 매번 생성하지 않고 멤버 변수로 재사용 (SSL 핸드셰이크 시간 단축)
    private final HttpClient httpClient = HttpClient.newHttpClient();
	

    
     // 50단어도 1~2초 만에 한국어 뜻으로 변환해 주는 초고속 API
     @PostMapping("/auto-fill")
     public ResponseEntity<?> autoFillVocabulary(@RequestBody List<String> simplifiedList) {
         if (simplifiedList == null || simplifiedList.isEmpty()) {
             return ResponseEntity.badRequest().body("단어 목록이 비어 있습니다.");
         }

         // 1. 공백 제거 및 중복 제거
         List<String> cleanWords = simplifiedList.stream()
                 .map(s -> s == null ? "" : s.trim())
                 .filter(s -> !s.isEmpty())
                 .distinct()
                 .toList();

         if (cleanWords.isEmpty()) {
             return ResponseEntity.badRequest().body("유효한 단어 목록이 비어 있습니다.");
         }

         // 외부 응답이 HTML이거나 비정상일 때 사용할 기본 목록 (뜻만 빈 값)
         List<Map<String,String>> fallbackList = cleanWords.stream()
                 .map(word -> Map.of("simplified", word, "meaning", ""))
                 .toList();

         try {
             // 2. 단어들을 줄바꿈(\n)으로 합쳐서 1회 요청으로 일괄 번역
             String joinedText = String.join("\n", cleanWords);
             String encodedText = java.net.URLEncoder.encode(joinedText, StandardCharsets.UTF_8);

             String url = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=zh-CN&tl=ko&dt=t&q=" + encodedText;

             HttpRequest request = HttpRequest.newBuilder()
                     .uri(URI.create(url))
                     .header("User-Agent", "Mozilla/5.0")
                     .GET()
                     .build();

             HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
             String body = response.body() == null ? "" : response.body().trim();

             // 3. 상태 코드가 200이 아니거나 '<'로 시작하는 HTML 응답이면 파싱하지 않고 fallback 반환
             if (response.statusCode() != 200 || body.isEmpty() || body.startsWith("<")) {
                 return ResponseEntity.ok(fallbackList);
             }

             // 4. 응답 JSON 파싱하여 줄 단위로 뜻 매핑
             JsonNode root = objectMapper.readTree(body);
             if (root == null || !root.isArray() || root.size() == 0 || !root.get(0).isArray()) {
                 return ResponseEntity.ok(fallbackList);
             }

             StringBuilder translatedBuilder = new StringBuilder();
             for (JsonNode sentenceNode : root.get(0)) {
                 if (sentenceNode != null && sentenceNode.isArray() && sentenceNode.size() > 0) {
                     translatedBuilder.append(sentenceNode.get(0).asText(""));
                 }
             }

             String[] meanings = translatedBuilder.toString().split("\n", -1);

             List<Map<String,String>> resultList = new ArrayList<>();
             for (int i = 0; i < cleanWords.size(); i++) {
                 String word = cleanWords.get(i);
                 String meaning = (i < meanings.length) ? meanings[i].trim() : "";
                 resultList.add(Map.of(
                         "simplified", word,
                         "meaning", meaning
                 ));
             }

             return ResponseEntity.ok(resultList);

         } catch (Exception e) {
             e.printStackTrace();
             return ResponseEntity.ok(fallbackList);
         }
     }
    
	// 1. 관리용 전체 단어 조회 (최신순)
	@GetMapping
	public List<Vocabulary> getAllVocab() {
	    return repository.findAllByOrderByIdDesc();
	}
	
	//단어목록 추출기
	@GetMapping("/export-dict")
	public ResponseEntity<byte[]> exportDictJson() throws Exception {
	    List<Vocabulary> allVocab = repository.findAllByOrderByIdDesc();

	    Map<String, Map<String, String>> dictMap = new LinkedHashMap<>();
	    for (Vocabulary v : allVocab) {
	        if (v.getSimplified() != null && !v.getSimplified().isBlank()) {
	            Map<String, String> entry = new LinkedHashMap<>();
	            entry.put("pinyin", v.getPinyin() != null ? v.getPinyin() : "");
	            entry.put("meaning", v.getMeaning() != null ? v.getMeaning() : "");
	            dictMap.put(v.getSimplified().trim(), entry);
	        }
	    }

	    ObjectMapper mapper = new ObjectMapper();
	    String prettyJson = mapper.writerWithDefaultPrettyPrinter().writeValueAsString(dictMap);
	    byte[] jsonBytes = prettyJson.getBytes(StandardCharsets.UTF_8);

	    HttpHeaders headers = new HttpHeaders();
	    headers.setContentType(MediaType.APPLICATION_JSON);
	    headers.set(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"dict.json\"");

	    return ResponseEntity.ok()
	            .headers(headers)
	            .body(jsonBytes);
	}
	
	// ★ 중복 제외 일괄 등록 API
    @PostMapping("/bulk")
    public ResponseEntity<BulkInsertResponse> addBulkVocabulary(@RequestBody List<Vocabulary> vocabList) {
        if (vocabList == null || vocabList.isEmpty()) {
            return ResponseEntity.ok(new BulkInsertResponse(0, 0, Collections.emptyList(), Collections.emptyList()));
        }

        // 1. 요청으로 들어온 간체 목록 추출 (공백 제거)
        List<String> incomingSimplified = vocabList.stream()
                .map(v -> v.getSimplified().trim())
                .filter(s -> !s.isEmpty())
                .collect(Collectors.toList());

        // 2. DB에 이미 존재하는 간체 조회
        Set<String> existingInDb = repository.findExistingSimplified(incomingSimplified);

        // 3. 필터링: DB에 없고, 이번 요청 리스트 내부에서도 중복되지 않은 단어만 추출
        List<Vocabulary> toInsert = new ArrayList<>();
        List<String> skippedWords = new ArrayList<>();
        Set<String> processedInBatch = new HashSet<>();

        for (Vocabulary vocab : vocabList) {
            String word = vocab.getSimplified().trim();
            vocab.setSimplified(word);

            // DB에 이미 있거나, 이번 배치 안에서 이미 처리된 간체면 스킵
            if (existingInDb.contains(word) || processedInBatch.contains(word)) {
                if (!skippedWords.contains(word)) {
                    skippedWords.add(word);
                }
            } else {
                processedInBatch.add(word);
                toInsert.add(vocab);
            }
        }

        // 4. 새로운 단어만 일괄 저장
        List<Vocabulary> savedList = Collections.emptyList();
        if (!toInsert.isEmpty()) {
            savedList = repository.saveAll(toInsert);
        }

        BulkInsertResponse response = new BulkInsertResponse(
                savedList.size(),
                skippedWords.size(),
                skippedWords,
                savedList
        );

        return ResponseEntity.ok(response);
    }
	
	// 4. 단어 개별 수정
	@PutMapping("/{id}")
	public ResponseEntity<Vocabulary> updateVocabulary(
	        @PathVariable Long id,
	        @RequestBody Vocabulary updated) {
	    return repository.findById(id)
	            .map(vocab -> {
	                vocab.setSimplified(updated.getSimplified());
	                vocab.setPinyin(updated.getPinyin() != null ? updated.getPinyin() : "");
	                vocab.setMeaning(updated.getMeaning());
	                return ResponseEntity.ok(repository.save(vocab));
	            })
	            .orElse(ResponseEntity.notFound().build());
	}
	
	// 5. 단어 개별 삭제
	@DeleteMapping("/{id}")
	public ResponseEntity<Void> deleteVocabulary(@PathVariable Long id) {
	    if (!repository.existsById(id)) {
	        return ResponseEntity.notFound().build();
	    }
	    repository.deleteById(id);
	    return ResponseEntity.noContent().build();
	}
}