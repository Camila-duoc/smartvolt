package cl.smartvolt.backend.repository;

import cl.smartvolt.backend.model.Solicitud;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface SolicitudRepository extends JpaRepository<Solicitud, String> {
    List<Solicitud> findBySiteId(String siteId);
    List<Solicitud> findByWorkerId(String workerId);
}
