package com.example.demo.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.example.demo.entity.WrongAnswer;

@Repository
public interface WrongAnswerRepository extends JpaRepository<WrongAnswer, Long>{
	// 1. 특정 퀴즈 모드의 오답 목록 전체 조회
    List<WrongAnswer> findByQuizMode(String quizMode);

    // 2. 해당 모드에 이미 오답으로 등록되어 있는지 단어 조회
    Optional<WrongAnswer> findByQuizModeAndSimplified(String quizMode, String simplified);

    // 3. 수동 삭제용
    void deleteByQuizModeAndSimplified(String quizMode, String simplified);
}