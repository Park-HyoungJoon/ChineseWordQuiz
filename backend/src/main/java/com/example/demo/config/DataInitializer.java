package com.example.demo.config;

import java.io.InputStream;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

import org.springframework.boot.CommandLineRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import com.example.demo.entity.Vocabulary;
import com.example.demo.repository.VocabularyRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Component
@RequiredArgsConstructor
public class DataInitializer implements CommandLineRunner {

	private final VocabularyRepository repository;
	private final ObjectMapper objectMapper = new ObjectMapper();

	@Override
	public void run(String... args) throws Exception {
		if (repository.count() > 0) {
			log.info("=== DB에 이미 {}개의 단어가 존재하므로 dict.json 초기화를 건너뜁니다. ===", repository.count());
			return;
		}

		ClassPathResource resource = new ClassPathResource("dict.json");
		if (!resource.exists()) {
			log.info("dict.json 파일이 존재하지 않아 시드 데이터 초기화를 건너뜁니다.");
			return;
		}

		try (InputStream is = resource.getInputStream()) {
			JsonNode rootNode = objectMapper.readTree(is);
			List<Vocabulary> toInsert = new ArrayList<>();

			Iterator<Map.Entry<String, JsonNode>> fields = rootNode.fields();
			while (fields.hasNext()) {
				Map.Entry<String, JsonNode> entry = fields.next();
				String simp = entry.getKey().trim();
				JsonNode valNode = entry.getValue();

				if (!simp.isEmpty() && valNode != null && valNode.isObject()) {
					Vocabulary v = new Vocabulary();
					v.setSimplified(simp);
					v.setPinyin(valNode.path("pinyin").asText(""));
					v.setMeaning(valNode.path("meaning").asText(""));
					toInsert.add(v);
				}
			}

			if (!toInsert.isEmpty()) {
				repository.saveAll(toInsert);
				log.info("=== 최초 실행: dict.json 초기 시드 단어 {}건 DB 적재 완료 ===", toInsert.size());
			}
		} catch (Exception e) {
			log.error("dict.json 데이터 초기 적재 중 오류 발생: {}", e.getMessage(), e);
		}
	}
}