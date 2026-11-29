package com.example.demo.repository;

import java.util.List;
import java.util.Set;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.example.demo.entity.Vocabulary;

public interface VocabularyRepository extends JpaRepository<Vocabulary, Long>{
	// 전체 단어를 랜덤 순서로 조회
    @Query(value = "SELECT * FROM vocabulary ORDER BY RAND()", nativeQuery = true)
    List<Vocabulary> findAllRandom();
    
 // 관리용: 전체 단어 번호 역순(최신순) 조회
    List<Vocabulary> findAllByOrderByIdDesc();
    
    // ★ 입력된 간체 목록 중 이미 DB에 존재하는 간체들만 조회
    @Query("SELECT v.simplified FROM Vocabulary v WHERE v.simplified IN :simplifiedList")
    Set<String> findExistingSimplified(@Param("simplifiedList") List<String> simplifiedList);
    
    boolean existsBySimplified(String simplified);
}
