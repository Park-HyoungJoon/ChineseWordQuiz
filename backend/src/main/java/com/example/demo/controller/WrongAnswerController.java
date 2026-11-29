package com.example.demo.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.demo.entity.WrongAnswer;
import com.example.demo.repository.WrongAnswerRepository;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/wrong")
@RequiredArgsConstructor
@CrossOrigin(origins = {"http://localhost", "http://localhost:80", "http://localhost:3000", "http://localhost:5173"})
public class WrongAnswerController {
	private final WrongAnswerRepository wrongRepo;
	
	// 1. 특정 모드의 오답 리스트 조회 (GET /api/wrong/SIMP_TO_MEAN)
	@GetMapping("/{quizMode}")
	public ResponseEntity<List<WrongAnswer>> getWrongList(@PathVariable String quizMode) {
	    return ResponseEntity.ok(wrongRepo.findByQuizMode(quizMode));
	}
	
	// 2. 일반 퀴즈에서 오답 발생 시 DB 등록 (POST /api/wrong)
	@PostMapping
	@Transactional
	public ResponseEntity<?> addWrongAnswer(@RequestBody WrongAnswer request) {
	    if (request.getSimplified() == null || request.getSimplified().trim().isEmpty()) {
	        return ResponseEntity.badRequest().body("단어 정보가 비어 있습니다.");
	    }
	
	    // 이미 오답노트에 존재하지 않을 때만 신규 등록 (stars = 0)
	    if (wrongRepo.findByQuizModeAndSimplified(request.getQuizMode(), request.getSimplified().trim()).isEmpty()) {
	        request.setSimplified(request.getSimplified().trim());
	        request.setStars(0);
	        wrongRepo.save(request);
	    }
	    return ResponseEntity.ok(Map.of("message", "오답 등록 완료"));
	}
	
	// 3. 오답 복습 퀴즈에서 정답 시 별 추가 (PATCH /api/wrong/star)
	// 5개가 되면 DB에서 자동 영구 삭제(졸업)
	@PatchMapping("/star")
	@Transactional
	public ResponseEntity<?> incrementStar(@RequestBody Map<String, String> payload) {
	    String quizMode = payload.get("quizMode");
	    String simplified = payload.get("simplified");
	
	    if (quizMode == null || simplified == null) {
	        return ResponseEntity.badRequest().body("파라미터가 누락되었습니다.");
	    }
	
	    var opt = wrongRepo.findByQuizModeAndSimplified(quizMode, simplified.trim());
	    if (opt.isPresent()) {
	        WrongAnswer wa = opt.get();
	        int nextStars = wa.getStars() + 1;
	
	        if (nextStars >= 5) {
	            // ★ 5개 달성: 오답노트 졸업 -> DB 테이블에서 레코드 삭제
	            wrongRepo.delete(wa);
	            return ResponseEntity.ok(Map.of("status", "GRADUATED", "stars", nextStars));
	        } else {
	            wa.setStars(nextStars);
	            wrongRepo.save(wa);
	            return ResponseEntity.ok(Map.of("status", "UPDATED", "stars", nextStars));
	        }
	    }
	    return ResponseEntity.notFound().build();
	}
	
	// 4. 테이블의 [X] 버튼 클릭 시 수동 삭제 (DELETE /api/wrong)
	@DeleteMapping
	@Transactional
	public ResponseEntity<?> deleteWrongAnswer(@RequestParam String quizMode, @RequestParam String simplified) {
	    wrongRepo.deleteByQuizModeAndSimplified(quizMode, simplified.trim());
	    return ResponseEntity.ok(Map.of("message", "삭제 완료"));
	}
}