package cl.smartvolt.backend.repository;

import cl.smartvolt.backend.model.Asistencia;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AsistenciaRepository extends JpaRepository<Asistencia, String> {
    List<Asistencia> findBySiteIdAndWorkerId(String siteId, String workerId);
    List<Asistencia> findBySiteId(String siteId);
    List<Asistencia> findByWorkerId(String workerId);
}
