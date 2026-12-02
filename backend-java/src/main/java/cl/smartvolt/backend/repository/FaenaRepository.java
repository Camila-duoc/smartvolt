package cl.smartvolt.backend.repository;

import cl.smartvolt.backend.model.Faena;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface FaenaRepository extends JpaRepository<Faena, String> {
}
